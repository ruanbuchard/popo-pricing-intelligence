import { type Decimal, UM, lerDecimal, precoComercialMinimo, valorCobrado } from "./decimal";
import type { ErroCalculo } from "./erros";
import { margemContribuicao } from "./precos";
import { type Campo, type Dado, type Qualidade, lerCampo, qualidadeDosCampos } from "./qualidade";

export interface EntradasDesconto {
  /** Preço de tabela (pressupõe a devolução da bateria usada). */
  precoTabela: Dado;
  /** Desconto como fração do preço de tabela ("0.10" = 10%). Decisão do usuário, não dado cadastrado. */
  desconto: string;
  custo: Dado;
  /** Var da condição de pagamento usada na venda (T + V + G da modalidade). */
  percentualVariavel: Dado;
  /**
   * Var da condição de referência do preço de tabela, para medir a perda de
   * margem. Se omitido, é igual a `percentualVariavel`.
   */
  percentualVariavelTabela?: Dado;
  /**
   * Limite de desconto do Vendedor (RN-V02). Obrigatório: `null` significa
   * "não configurado", e então o Vendedor NÃO pode aplicar desconto (AUD-04).
   */
  limiteVendedor: string | null;
  /**
   * F: despesas fixas rateadas, % do preço (Fase 06). Opcional: quando
   * informado, calcula o resultado operacional estimado da venda.
   */
  despesasFixasRateadas?: Dado;
}

export interface ResultadoDesconto {
  erros: ErroCalculo[];
  /** Preço com desconto exato: Ptab × (1 − d). */
  precoComDesconto: Decimal | null;
  /** Preço efetivamente cobrado, em centavos. As margens usam este valor (REV-03). */
  precoCobrado: Decimal | null;
  /** Desconto que o cliente recebe de fato depois do arredondamento: 1 − cobrado / Ptab. */
  descontoEfetivo: Decimal | null;
  /** Despesas variáveis da venda em reais: cobrado × Var (tributos, despesas e taxa). Fase 06. */
  despesasVariaveis: Decimal | null;
  margemContribuicao: Decimal | null;
  margemContribuicaoPercentual: Decimal | null;
  /** Margem de contribuição no preço de tabela, com o Var de tabela (Fase 06). */
  margemContribuicaoTabela: Decimal | null;
  /** Redução da contribuição em reais: MCtab − MCd (Fase 06). */
  reducaoMargem: Decimal | null;
  /** Fração da margem de contribuição de tabela perdida com o desconto. */
  perdaMargem: Decimal | null;
  /** Resultado operacional estimado da venda: MCd − F × cobrado (Fase 06). Não é lucro líquido. */
  resultadoOperacional: Decimal | null;
  /** Resultado operacional estimado em % do preço cobrado. */
  margemOperacional: Decimal | null;
  /** Volume adicional para manter a contribuição total: MCtab / MCd − 1. */
  volumeAdicional: Decimal | null;
  /** true quando nenhum volume compensa (margem com desconto ≤ 0). */
  impossivelCompensar: boolean;
  precoEquilibrio: Decimal | null;
  abaixoDoEquilibrio: boolean;
  /**
   * Item 13 (Fase 05): menor preço que o Vendedor pode cobrar sozinho,
   * Ptab × (1 − limite) arredondado para CIMA. Assim o desconto efetivo nunca
   * passa do limite. `null` quando o limite não está configurado.
   */
  precoMinimoVendedor: Decimal | null;
  /** true se o Vendedor pode aplicar sozinho (RN-V04, limite configurado e respeitado). */
  aprovadoParaVendedor: boolean;
  motivosBloqueio: string[];
  /**
   * REV-02: qualidade no mesmo formato de `calcularPrecos`.
   * - venda: preço cobrado, margem e equilíbrio (Ptab, C, Var)
   * - comparacaoTabela: perda de margem e volume adicional (também Var de tabela)
   */
  qualidade: Qualidade;
  indicadores: { venda: Qualidade; comparacaoTabela: Qualidade; operacional: Qualidade };
}

/** Simula um desconto sobre o preço de tabela (RN-V01 a RN-V05). */
export function simularDesconto(e: EntradasDesconto): ResultadoDesconto {
  const erros: ErroCalculo[] = [];
  const c = {
    Ptab: lerCampo("Preço de tabela", e.precoTabela, erros),
    C: lerCampo("Custo", e.custo, erros),
    Var: lerCampo("Percentual variável", e.percentualVariavel, erros),
    VarTab: lerCampo("Percentual variável de tabela", e.percentualVariavelTabela ?? e.percentualVariavel, erros),
    F: lerCampo("Despesas fixas rateadas", e.despesasFixasRateadas, erros),
  };
  const ld = lerDecimal(e.desconto);
  if (!ld.ok) erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Desconto: ${ld.motivo}.` });
  let limite: Decimal | null = null;
  if (e.limiteVendedor !== null) {
    const ll = lerDecimal(e.limiteVendedor);
    if (!ll.ok) erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Limite do Vendedor: ${ll.motivo}.` });
    else limite = ll.valor;
  }
  const d = ld.ok ? ld.valor : null;

  let erroEntrada = !ld.ok || (e.limiteVendedor !== null && limite === null);
  if (d !== null && (d.lt(0) || d.gte(1))) {
    erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: "O desconto precisa ser de 0% até menos de 100%." });
    erroEntrada = true;
  }
  if ((c.Ptab.valor !== null && c.Ptab.valor.lte(0)) || (c.C.valor !== null && c.C.valor.lte(0))) {
    erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "Preço de tabela e custo precisam ser maiores que zero." });
    if (c.Ptab.valor?.lte(0)) c.Ptab.invalido = true;
    if (c.C.valor?.lte(0)) c.C.invalido = true;
  }
  if (c.F.valor !== null && (c.F.valor.lt(0) || c.F.valor.gte(1))) {
    erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: "Despesas fixas rateadas precisam estar entre 0% e menos de 100%." });
    c.F.invalido = true;
  }
  for (const k of ["Var", "VarTab"] as const) {
    const p = c[k].valor;
    if (p !== null && (p.lt(0) || p.gte(1))) {
      erros.push({ codigo: "VARIAVEIS_EXCEDEM_100", mensagem: "O percentual variável precisa estar entre 0% e menos de 100%." });
      c[k].invalido = true;
    }
  }
  if (limite !== null && (limite.lt(0) || limite.gte(1))) {
    erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: "O limite do Vendedor precisa estar entre 0% e menos de 100%." });
    erroEntrada = true;
  }

  const r: ResultadoDesconto = {
    erros,
    precoComDesconto: null,
    precoCobrado: null,
    precoMinimoVendedor: null,
    descontoEfetivo: null,
    despesasVariaveis: null,
    margemContribuicao: null,
    margemContribuicaoPercentual: null,
    margemContribuicaoTabela: null,
    reducaoMargem: null,
    perdaMargem: null,
    resultadoOperacional: null,
    margemOperacional: null,
    volumeAdicional: null,
    impossivelCompensar: false,
    precoEquilibrio: null,
    abaixoDoEquilibrio: false,
    aprovadoParaVendedor: false,
    motivosBloqueio: [],
    qualidade: qualidadeDosCampos([], true),
    indicadores: {
      venda: qualidadeDosCampos([], true),
      comparacaoTabela: qualidadeDosCampos([], true),
      operacional: qualidadeDosCampos([], true),
    },
  };

  const camposVenda: Campo[] = [c.Ptab, c.C, c.Var];
  const camposTabela: Campo[] = [...camposVenda, c.VarTab];
  const pronto = (campos: readonly Campo[]) => campos.every((x) => x.valor !== null && !x.invalido);
  let erroCobrado = false;

  if (!erroEntrada && d !== null && pronto(camposVenda)) {
    const Ptab = c.Ptab.valor!;
    const C = c.C.valor!;
    const Var = c.Var.valor!;
    const Pd = Ptab.times(UM.minus(d));
    const cobrado = valorCobrado(Pd);
    r.precoComDesconto = Pd;

    if (cobrado.lte(0)) {
      // REV-03: desconto extremo arredondado a R$ 0,00 tornaria as margens uma divisão por zero.
      erroCobrado = true;
      erros.push({
        codigo: "PRECO_COBRADO_INVALIDO",
        mensagem: "Com esse desconto, o preço cobrado fica em R$ 0,00. Nenhuma margem pode ser calculada.",
      });
    } else {
      const MCd = margemContribuicao(cobrado, Var, C);
      const Pec = C.div(UM.minus(Var));
      r.precoCobrado = cobrado;
      r.descontoEfetivo = UM.minus(cobrado.div(Ptab));
      r.despesasVariaveis = cobrado.times(Var);
      r.margemContribuicao = MCd;
      r.margemContribuicaoPercentual = MCd.div(cobrado);
      r.precoEquilibrio = Pec;
      r.abaixoDoEquilibrio = cobrado.lt(Pec);
      if (MCd.lte(0)) r.impossivelCompensar = true;

      if (pronto([c.VarTab])) {
        const MCtab = margemContribuicao(Ptab, c.VarTab.valor!, C);
        r.margemContribuicaoTabela = MCtab;
        r.reducaoMargem = MCtab.minus(MCd);
        if (MCtab.gt(0)) {
          r.perdaMargem = UM.minus(MCd.div(MCtab));
          if (MCd.gt(0)) r.volumeAdicional = MCtab.div(MCd).minus(1);
        }
      }

      if (pronto([c.F]) && c.F.valor!.plus(Var).lt(1)) {
        const MO = MCd.minus(c.F.valor!.times(cobrado));
        r.resultadoOperacional = MO;
        r.margemOperacional = MO.div(cobrado);
      }

      if (r.abaixoDoEquilibrio) {
        r.motivosBloqueio.push("Preço abaixo do equilíbrio da contribuição: precisa de aprovação do Gestor.");
      }
      if (limite === null) {
        if (!d.isZero()) r.motivosBloqueio.push("Limite de desconto do Vendedor não configurado: só o Gestor aprova.");
      } else {
        // Item 13 (Fase 05): o limite é absoluto. O preço mínimo autorizado é arredondado
        // para cima, então o desconto efetivo (1 − cobrado / Ptab) nunca ultrapassa o limite.
        // Ex.: 10,06 com limite de 10% → 9,054 → mínimo 9,06.
        const minimo = precoComercialMinimo(Ptab.times(UM.minus(limite)));
        r.precoMinimoVendedor = minimo;
        if (cobrado.lt(minimo)) r.motivosBloqueio.push("Desconto acima do limite do Vendedor.");
      }
      r.aprovadoParaVendedor = r.motivosBloqueio.length === 0;
    }
  }

  if (r.precoCobrado === null && r.motivosBloqueio.length === 0) {
    r.motivosBloqueio.push("Simulação não calculada: dados faltando ou inválidos.");
  }

  const invalidoGeral = erroEntrada || erroCobrado;
  r.indicadores = {
    venda: qualidadeDosCampos(camposVenda, invalidoGeral),
    comparacaoTabela: qualidadeDosCampos(camposTabela, invalidoGeral),
    operacional: qualidadeDosCampos(
      [...camposVenda, c.F],
      invalidoGeral || (c.F.valor !== null && c.Var.valor !== null && c.F.valor.plus(c.Var.valor).gte(1)),
    ),
  };
  r.qualidade = qualidadeDosCampos(camposTabela, erros.length > 0);
  return r;
}
