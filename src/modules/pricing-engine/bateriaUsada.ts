import { type Decimal, UM, lerDecimal, precoComercialMinimo, valorCobrado } from "./decimal";
import type { ErroCalculo } from "./erros";
import { margemContribuicao } from "./precos";
import { type Campo, type Dado, type Qualidade, type StatusDado, lerCampo, qualidadeDosCampos } from "./qualidade";
import { type Vigencia, selecionarVigente } from "./vigencia";

/**
 * Bateria usada (RN-B01 a RN-B04, AUD-06).
 *
 * - O preço de tabela pressupõe que o cliente devolve a bateria usada.
 * - Sem devolução, cobra-se um adicional por categoria ou tamanho da bateria.
 * - Receber a bateria usada tem um benefício econômico líquido (por exemplo,
 *   valor de sucata menos manuseio), parametrizável e lançado em linha própria.
 * - O custo de aquisição é sempre o BRUTO: o benefício nunca é abatido do custo
 *   e também somado aqui (RN-B03).
 * - Regra H-02 (confirmada pelo proprietário em 13/12/2026): o desconto
 *   incide só sobre o preço da bateria nova; o adicional não tem desconto.
 */

export interface AdicionalPorCategoria extends Vigencia {
  categoria: string;
  adicional: Dado;
}

/** Adicional vigente para a categoria na data; pendente se não houver cadastro. */
export function selecionarAdicional(tabela: readonly AdicionalPorCategoria[], categoria: string, data: string): Dado {
  const vigente = selecionarVigente(
    tabela.filter((t) => t.categoria === categoria),
    data,
  );
  return vigente
    ? vigente.adicional
    : { valor: null, status: "pendente", motivo: `Sem adicional cadastrado para a categoria ${categoria} em ${data}` };
}

export interface EntradasBateriaUsada {
  /** Preço de tabela da bateria nova, com devolução da usada. */
  precoTabela: Dado;
  /** Desconto sobre a bateria nova ("0.10" = 10%). Decisão do usuário, não dado cadastrado. */
  desconto: string;
  /** Custo de aquisição BRUTO da bateria nova. */
  custo: Dado;
  /** Var da venda (T + V + G), sobre o preço da bateria nova. */
  percentualVariavel: Dado;
  /** Adicional cobrado quando o cliente não devolve a usada, em reais. */
  adicionalSemDevolucao: Dado;
  /** Despesas que incidem sobre o adicional (tributos, taxa, comissão), fração do adicional. */
  percentualVariavelAdicional: Dado;
  /** Benefício econômico líquido de receber a bateria usada, em reais. */
  beneficioLiquidoBateriaUsada: Dado;
  /** Precisa ser false: o custo informado não pode já descontar a bateria usada. */
  custoJaAbateBateriaUsada: boolean;
}

export interface CenarioBateriaUsada {
  /** O que o cliente paga. */
  receita: Decimal;
  /** Margem de contribuição do cenário, incluindo a bateria usada. */
  margemContribuicao: Decimal;
  margemContribuicaoPercentual: Decimal;
}

export interface ResultadoBateriaUsada {
  erros: ErroCalculo[];
  faltantes: string[];
  status: StatusDado;
  precoBateriaNovaCobrado: Decimal | null;
  comDevolucao: CenarioBateriaUsada | null;
  semDevolucao: CenarioBateriaUsada | null;
  /** MC sem devolução − MC com devolução. Negativo = a empresa perde quando o cliente fica com a usada. */
  diferencaMargem: Decimal | null;
  /** true se o adicional líquido cobre o benefício que se deixa de receber. */
  adicionalCompensaBeneficio: boolean | null;
  /** Menor adicional que compensa o benefício, arredondado para cima ao centavo. */
  adicionalMinimoParaCompensar: Decimal | null;
  /** Hipoteses ainda nao validadas usadas no calculo (vazio quando nao ha). */
  hipoteses: string[];
  /**
   * REV-02: qualidade no mesmo formato de `calcularPrecos`. Um dado ausente
   * bloqueia só os indicadores que dependem dele.
   * - comDevolucao: Ptab, C, Var, B
   * - semDevolucao: Ptab, C, Var, A, VarA
   * - comparacao: diferença de margem e "adicional compensa" (todos)
   * - adicionalMinimo: B e VarA
   */
  usoEmpresarial: Qualidade["usoEmpresarial"];
  situacao: Qualidade["situacao"];
  indicadores: {
    comDevolucao: Qualidade;
    semDevolucao: Qualidade;
    comparacao: Qualidade;
    adicionalMinimo: Qualidade;
  };
  /** Regras de negocio ja confirmadas pelo proprietario aplicadas no calculo. */
  regrasAplicadas: string[];
}

export const REGRA_DESCONTO_ADICIONAL =
  "O desconto incide só sobre a bateria nova; o adicional pela não devolução não tem desconto (regra H-02, confirmada pelo proprietário em 13/12/2026).";

export function simularBateriaUsada(e: EntradasBateriaUsada): ResultadoBateriaUsada {
  const erros: ErroCalculo[] = [];
  if (e.custoJaAbateBateriaUsada) {
    erros.push({
      codigo: "BENEFICIO_DUPLICADO",
      mensagem:
        "O custo informado já desconta a bateria usada. Use o custo bruto e informe o benefício em linha própria (RN-B03).",
    });
  }
  const c = {
    Ptab: lerCampo("Preço de tabela", e.precoTabela, erros),
    C: lerCampo("Custo", e.custo, erros),
    Var: lerCampo("Percentual variável", e.percentualVariavel, erros),
    A: lerCampo("Adicional sem devolução", e.adicionalSemDevolucao, erros),
    VarA: lerCampo("Despesas sobre o adicional", e.percentualVariavelAdicional, erros),
    B: lerCampo("Benefício da bateria usada", e.beneficioLiquidoBateriaUsada, erros),
  };
  const ld = lerDecimal(e.desconto);
  if (!ld.ok) erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Desconto: ${ld.motivo}.` });
  const d = ld.ok ? ld.valor : null;
  let erroDesconto = !ld.ok;
  if (d !== null && (d.lt(0) || d.gte(1))) {
    erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: "O desconto precisa ser de 0% até menos de 100%." });
    erroDesconto = true;
  }

  const marcar = (campo: Campo, cond: boolean, codigo: ErroCalculo["codigo"], mensagem: string) => {
    if (campo.valor !== null && cond) {
      erros.push({ codigo, mensagem });
      campo.invalido = true;
    }
  };
  marcar(c.Ptab, !!c.Ptab.valor?.lte(0), "CUSTO_INVALIDO", "O preço de tabela precisa ser maior que zero.");
  marcar(c.C, !!c.C.valor?.lte(0), "CUSTO_INVALIDO", "O custo precisa ser maior que zero.");
  marcar(c.Var, !!(c.Var.valor?.lt(0) || c.Var.valor?.gte(1)), "VARIAVEIS_EXCEDEM_100", "O percentual variável precisa estar entre 0% e menos de 100%.");
  marcar(c.VarA, !!(c.VarA.valor?.lt(0) || c.VarA.valor?.gte(1)), "PERCENTUAL_INVALIDO", "As despesas sobre o adicional precisam estar entre 0% e menos de 100%.");
  marcar(c.A, !!c.A.valor?.lt(0), "VALOR_INVALIDO", "O adicional não pode ser negativo.");
  marcar(c.B, !!c.B.valor?.lt(0), "VALOR_INVALIDO", "O benefício da bateria usada não pode ser negativo.");

  const pronto = (campos: readonly Campo[]) => campos.every((x) => x.valor !== null && !x.invalido);
  const duplicado = e.custoJaAbateBateriaUsada;

  const r: ResultadoBateriaUsada = {
    erros,
    faltantes: [],
    status: "pendente",
    precoBateriaNovaCobrado: null,
    comDevolucao: null,
    semDevolucao: null,
    diferencaMargem: null,
    adicionalCompensaBeneficio: null,
    adicionalMinimoParaCompensar: null,
    hipoteses: [],
    usoEmpresarial: "bloqueado",
    situacao: "indicativo",
    indicadores: {
      comDevolucao: qualidadeDosCampos([], true),
      semDevolucao: qualidadeDosCampos([], true),
      comparacao: qualidadeDosCampos([], true),
      adicionalMinimo: qualidadeDosCampos([], true),
    },
    regrasAplicadas: [REGRA_DESCONTO_ADICIONAL],
  };

  // Preço da bateria nova efetivamente cobrado (REV-03).
  let Pnova: Decimal | null = null;
  let erroCobrado = false;
  if (!erroDesconto && d !== null && pronto([c.Ptab])) {
    const cobrado = valorCobrado(c.Ptab.valor!.times(UM.minus(d)));
    if (cobrado.lte(0)) {
      erroCobrado = true;
      erros.push({
        codigo: "PRECO_COBRADO_INVALIDO",
        mensagem: "Com esse desconto, o preço da bateria nova fica em R$ 0,00. Nenhuma margem pode ser calculada.",
      });
    } else {
      Pnova = cobrado;
      r.precoBateriaNovaCobrado = cobrado;
    }
  }

  const baseNova = [c.Ptab, c.C, c.Var];
  let mcNova: Decimal | null = null;
  if (!duplicado && Pnova !== null && pronto(baseNova)) {
    mcNova = margemContribuicao(Pnova, c.Var.valor!, c.C.valor!);
  }

  let mcCom: Decimal | null = null;
  if (mcNova !== null && Pnova !== null && pronto([c.B])) {
    mcCom = mcNova.plus(c.B.valor!);
    r.comDevolucao = { receita: Pnova, margemContribuicao: mcCom, margemContribuicaoPercentual: mcCom.div(Pnova) };
  }

  let mcSem: Decimal | null = null;
  let adicionalLiquido: Decimal | null = null;
  if (mcNova !== null && Pnova !== null && pronto([c.A, c.VarA])) {
    adicionalLiquido = c.A.valor!.times(UM.minus(c.VarA.valor!));
    mcSem = mcNova.plus(adicionalLiquido);
    const receitaSem = Pnova.plus(c.A.valor!); // > 0, porque Pnova > 0 e A ≥ 0
    r.semDevolucao = { receita: receitaSem, margemContribuicao: mcSem, margemContribuicaoPercentual: mcSem.div(receitaSem) };
  }

  if (mcCom !== null && mcSem !== null && adicionalLiquido !== null) {
    r.diferencaMargem = mcSem.minus(mcCom);
    r.adicionalCompensaBeneficio = adicionalLiquido.gte(c.B.valor!);
  }

  if (!duplicado && pronto([c.B, c.VarA])) {
    // VarA < 1 já validado: o divisor nunca é zero.
    r.adicionalMinimoParaCompensar = precoComercialMinimo(c.B.valor!.div(UM.minus(c.VarA.valor!)));
  }

  const invalidoNova = duplicado || erroDesconto || erroCobrado;
  const camposTodos = [c.Ptab, c.C, c.Var, c.A, c.VarA, c.B];
  r.indicadores = {
    comDevolucao: qualidadeDosCampos([...baseNova, c.B], invalidoNova),
    semDevolucao: qualidadeDosCampos([...baseNova, c.A, c.VarA], invalidoNova),
    comparacao: qualidadeDosCampos(camposTodos, invalidoNova),
    adicionalMinimo: qualidadeDosCampos([c.B, c.VarA], duplicado),
  };
  const geral = qualidadeDosCampos(camposTodos, erros.length > 0);
  r.status = geral.status;
  r.faltantes = geral.faltantes;
  r.usoEmpresarial = geral.usoEmpresarial;
  r.situacao = geral.situacao;
  return r;
}
