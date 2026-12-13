import { type Decimal, UM, lerDecimal, precoComercialMinimo, valorCobrado } from "./decimal";
import type { ErroCalculo } from "./erros";
import { margemContribuicao } from "./precos";
import { type Dado, type StatusDado, lerDado, piorStatus } from "./qualidade";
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
 * - HIPÓTESE pendente de validação: o desconto incide só sobre o preço da
 *   bateria nova; o adicional pela não devolução não é reduzido.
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
  precoTabela: string;
  /** Desconto sobre a bateria nova ("0.10" = 10%). */
  desconto: string;
  /** Custo de aquisição BRUTO da bateria nova. */
  custo: string;
  /** Var da venda (T + V + G), sobre o preço da bateria nova. */
  percentualVariavel: string;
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
  /** Regras de negocio ja confirmadas pelo proprietario aplicadas no calculo. */
  regrasAplicadas: string[];
}

export const REGRA_DESCONTO_ADICIONAL =
  "O desconto incide só sobre a bateria nova; o adicional pela não devolução não tem desconto (regra H-02, confirmada pelo proprietário em 13/12/2026).";

export function simularBateriaUsada(e: EntradasBateriaUsada): ResultadoBateriaUsada {
  const r: ResultadoBateriaUsada = {
    erros: [],
    faltantes: [],
    status: piorStatus([
      e.adicionalSemDevolucao.status,
      e.percentualVariavelAdicional.status,
      e.beneficioLiquidoBateriaUsada.status,
    ]),
    precoBateriaNovaCobrado: null,
    comDevolucao: null,
    semDevolucao: null,
    diferencaMargem: null,
    adicionalCompensaBeneficio: null,
    adicionalMinimoParaCompensar: null,
    hipoteses: [],
    regrasAplicadas: [REGRA_DESCONTO_ADICIONAL],
  };

  if (e.custoJaAbateBateriaUsada) {
    r.erros.push({
      codigo: "BENEFICIO_DUPLICADO",
      mensagem:
        "O custo informado já desconta a bateria usada. Use o custo bruto e informe o benefício em linha própria (RN-B03).",
    });
  }

  const textos = {
    "Preço de tabela": e.precoTabela,
    Desconto: e.desconto,
    Custo: e.custo,
    "Percentual variável": e.percentualVariavel,
  };
  const v: Record<string, Decimal> = {};
  for (const [nome, valor] of Object.entries(textos)) {
    const l = lerDecimal(valor);
    if (!l.ok) r.erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    else v[nome] = l.valor;
  }
  const dados = {
    "Adicional sem devolução": e.adicionalSemDevolucao,
    "Despesas sobre o adicional": e.percentualVariavelAdicional,
    "Benefício da bateria usada": e.beneficioLiquidoBateriaUsada,
  };
  for (const [nome, dado] of Object.entries(dados)) {
    const l = lerDado(dado);
    if (l.tipo === "ausente") r.faltantes.push(dado.motivo ? `${nome} (${dado.motivo})` : nome);
    else if (l.tipo === "invalido") r.erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    else v[nome] = l.valor;
  }
  if (r.erros.length > 0 || r.faltantes.length > 0) return r;

  const Ptab = v["Preço de tabela"]!;
  const d = v["Desconto"]!;
  const C = v["Custo"]!;
  const Var = v["Percentual variável"]!;
  const A = v["Adicional sem devolução"]!;
  const VarA = v["Despesas sobre o adicional"]!;
  const B = v["Benefício da bateria usada"]!;

  if (Ptab.lte(0) || C.lte(0)) r.erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "Preço de tabela e custo precisam ser maiores que zero." });
  if (d.lt(0) || d.gte(1)) r.erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: "O desconto precisa ser de 0% até menos de 100%." });
  if (Var.lt(0) || Var.gte(1)) r.erros.push({ codigo: "VARIAVEIS_EXCEDEM_100", mensagem: "O percentual variável precisa estar entre 0% e menos de 100%." });
  if (VarA.lt(0) || VarA.gte(1)) r.erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: "As despesas sobre o adicional precisam estar entre 0% e menos de 100%." });
  if (A.lt(0)) r.erros.push({ codigo: "VALOR_INVALIDO", mensagem: "O adicional não pode ser negativo." });
  if (B.lt(0)) r.erros.push({ codigo: "VALOR_INVALIDO", mensagem: "O benefício da bateria usada não pode ser negativo." });
  if (r.erros.length > 0) return r;

  const Pnova = valorCobrado(Ptab.times(UM.minus(d)));
  const mcNova = margemContribuicao(Pnova, Var, C);
  const mcCom = mcNova.plus(B);
  const adicionalLiquido = A.times(UM.minus(VarA));
  const mcSem = mcNova.plus(adicionalLiquido);
  const receitaSem = Pnova.plus(A);

  r.precoBateriaNovaCobrado = Pnova;
  r.comDevolucao = { receita: Pnova, margemContribuicao: mcCom, margemContribuicaoPercentual: mcCom.div(Pnova) };
  r.semDevolucao = { receita: receitaSem, margemContribuicao: mcSem, margemContribuicaoPercentual: mcSem.div(receitaSem) };
  r.diferencaMargem = mcSem.minus(mcCom);
  r.adicionalCompensaBeneficio = adicionalLiquido.gte(B);
  r.adicionalMinimoParaCompensar = precoComercialMinimo(B.div(UM.minus(VarA)));
  return r;
}
