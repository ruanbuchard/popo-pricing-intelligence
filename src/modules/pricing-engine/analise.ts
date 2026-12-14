import { type Decimal, UM, lerDecimal } from "./decimal";
import type { ErroCalculo } from "./erros";
import { type EntradasDesconto, type ResultadoDesconto, simularDesconto } from "./desconto";
import { type EntradasPreco, type LinhaMemoria, type ResultadoPrecos, calcularPrecos, margemContribuicao } from "./precos";
import { type Campo, type Dado, type Qualidade, avaliarQualidade, lerCampo, qualidadeDosCampos, somarComponentes } from "./qualidade";

/**
 * Fase 06: inteligência de precificação. Funções puras que reaproveitam o
 * motor (calcularPrecos e simularDesconto) para avaliar o preço de tabela e
 * comparar cenários. Nenhuma fórmula financeira fica na tela.
 */

/** Var = T + V + G como Dado: pendente se qualquer componente faltar; status é o pior. */
export function percentualVariavelDe(e: Pick<EntradasPreco, "tributos" | "despesasVariaveis" | "condicaoPagamento">): Dado {
  return somarComponentes([e.tributos, e.despesasVariaveis, e.condicaoPagamento], "percentual variável");
}

export type ClassificacaoPreco =
  | "atinge_meta"
  | "abaixo_meta"
  | "contribuicao_insuficiente"
  | "contribuicao_nula"
  | "contribuicao_negativa"
  | "dados_insuficientes";

/** Sinal da margem de contribuição: negativa (MC < 0), nula (MC = 0) ou positiva (MC > 0). */
export type SinalContribuicao = "negativa" | "nula" | "positiva";

export function sinalContribuicao(mc: Decimal | null): SinalContribuicao | null {
  if (mc === null) return null;
  if (mc.isZero()) return "nula";
  return mc.lt(0) ? "negativa" : "positiva";
}

export const SINAIS_CONTRIBUICAO: Record<SinalContribuicao, string> = {
  negativa: "Contribuição negativa: a venda não cobre custo e despesas variáveis.",
  nula: "Contribuição nula: a venda só cobre custo e despesas variáveis, sem sobra.",
  positiva: "Contribuição positiva: sobra valor para despesas fixas e resultado.",
};

/** Textos das classificações. Nenhuma delas autoriza uma venda real: os dados do MVP são fictícios. */
export const CLASSIFICACOES: Record<ClassificacaoPreco, { titulo: string; explicacao: string; tom: "positivo" | "atencao" | "negativo" | "neutro" }> = {
  atinge_meta: {
    titulo: "Atinge a meta",
    explicacao: "O preço cobre custo, despesas variáveis, o rateio estimado das despesas fixas e a margem desejada.",
    tom: "positivo",
  },
  abaixo_meta: {
    titulo: "Abaixo da meta",
    explicacao: "O preço cobre custo, despesas variáveis e o rateio estimado, mas não chega à margem desejada.",
    tom: "atencao",
  },
  contribuicao_insuficiente: {
    titulo: "Contribuição insuficiente para cobrir o rateio estimado",
    explicacao: "Cada venda contribui, mas não o bastante para pagar a parte estimada das despesas fixas.",
    tom: "negativo",
  },
  contribuicao_nula: {
    titulo: "Contribuição nula",
    explicacao: "O preço cobre exatamente custo e despesas variáveis: nada sobra para as despesas fixas.",
    tom: "negativo",
  },
  contribuicao_negativa: {
    titulo: "Contribuição negativa",
    explicacao: "O preço não cobre o custo e as despesas variáveis: cada venda reduz o resultado.",
    tom: "negativo",
  },
  dados_insuficientes: {
    titulo: "Dados insuficientes",
    explicacao: "Falta informação para avaliar este preço. Veja a lista de dados faltantes.",
    tom: "neutro",
  },
};

/**
 * Classifica um preço pelos indicadores disponíveis, do mais grave ao melhor.
 * Recebe valores já calculados pelo motor; `null` significa "não calculável".
 */
export function classificarPreco(i: {
  margemContribuicao: Decimal | null;
  resultadoOperacional: Decimal | null;
  preco: Decimal | null;
  precoAlvoComercial: Decimal | null;
}): ClassificacaoPreco {
  if (i.margemContribuicao === null) return "dados_insuficientes";
  if (i.margemContribuicao.lt(0)) return "contribuicao_negativa";
  if (i.margemContribuicao.isZero()) return "contribuicao_nula";
  if (i.resultadoOperacional === null) return "dados_insuficientes";
  if (i.resultadoOperacional.lt(0)) return "contribuicao_insuficiente";
  if (i.precoAlvoComercial === null || i.preco === null) return "dados_insuficientes";
  return i.preco.gte(i.precoAlvoComercial) ? "atinge_meta" : "abaixo_meta";
}

export interface IndicadoresNoPreco {
  preco: Decimal | null;
  margemContribuicao: Decimal | null;
  margemContribuicaoPercentual: Decimal | null;
  /** Resultado operacional unitário estimado: MC − F × P. Não é lucro líquido. */
  resultadoOperacional: Decimal | null;
  margemOperacional: Decimal | null;
  /** Acréscimo sobre o custo: P / C − 1. Não é margem de contribuição. */
  acrescimoSobreCusto: Decimal | null;
}

export interface AnalisePreco {
  versaoMotor: string;
  /** Resultado oficial de calcularPrecos (Pec, Peo, preço-alvo, markup). */
  precos: ResultadoPrecos;
  /** Indicadores calculados SOBRE O PREÇO DE TABELA. */
  tabela: IndicadoresNoPreco;
  /** Indicadores calculados SOBRE O PREÇO-ALVO COMERCIAL. */
  alvo: IndicadoresNoPreco;
  /** Preço de tabela − preço-alvo comercial. */
  diferencaAbsoluta: Decimal | null;
  /** (Preço de tabela − preço-alvo comercial) / preço-alvo comercial. */
  diferencaPercentual: Decimal | null;
  /**
   * Reajuste necessário para atingir o preço-alvo: (Palvo comercial − Ptab) / Ptab.
   * Base é o preço ATUAL (diferente de `diferencaPercentual`, cuja base é o alvo).
   * Negativo quando o preço atual já passa do alvo.
   */
  reajusteNecessario: Decimal | null;
  /** Sinal da margem de contribuição no preço de tabela. */
  sinalContribuicao: SinalContribuicao | null;
  classificacao: ClassificacaoPreco;
  erros: ErroCalculo[];
  /** Linhas extras da memória de cálculo (as do preço-alvo estão em `precos.memoria`). */
  memoria: LinhaMemoria[];
  /**
   * Qualidade por indicador (REV-02):
   * - tabelaContribuicao: MC e acréscimo no preço de tabela (Ptab, C, T, V, G)
   * - tabelaOperacional: resultado operacional no preço de tabela (+ F)
   * - comparacaoMeta: diferença para o preço-alvo e classificação (+ F, L)
   */
  indicadores: {
    tabelaContribuicao: Qualidade;
    tabelaOperacional: Qualidade;
    comparacaoMeta: Qualidade;
  };
}

function indicadoresEm(preco: Decimal, Var: Decimal, C: Decimal, F: Decimal | null): IndicadoresNoPreco {
  const MC = margemContribuicao(preco, Var, C);
  const MO = F === null ? null : MC.minus(F.times(preco));
  return {
    preco,
    margemContribuicao: MC,
    margemContribuicaoPercentual: MC.div(preco),
    resultadoOperacional: MO,
    margemOperacional: MO === null ? null : MO.div(preco),
    acrescimoSobreCusto: preco.div(C).minus(UM),
  };
}

const VAZIO: IndicadoresNoPreco = {
  preco: null,
  margemContribuicao: null,
  margemContribuicaoPercentual: null,
  resultadoOperacional: null,
  margemOperacional: null,
  acrescimoSobreCusto: null,
};

/**
 * Avalia o preço de tabela contra o preço-alvo (Fase 06, seção 5).
 * Um dado ausente bloqueia só os indicadores que dependem dele.
 */
export function analisarPreco(entradas: EntradasPreco & { precoTabela: Dado }): AnalisePreco {
  const precos = calcularPrecos(entradas);
  const erros: ErroCalculo[] = [...precos.erros];
  const memoria: LinhaMemoria[] = [];
  const ptab: Campo = lerCampo("Preço de tabela", entradas.precoTabela, erros);
  if (ptab.valor !== null && ptab.valor.lte(0)) {
    erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "O preço de tabela precisa ser maior que zero." });
    ptab.invalido = true;
  }

  const Var = precos.percentualVariavel;
  const C = precos.precoEquilibrioContribuicao !== null ? lerDecimalOuNulo(entradas.custo.valor) : null;
  const F = precos.precoEquilibrioOperacional !== null ? lerDecimalOuNulo(entradas.despesasFixasRateadas?.valor ?? null) : null;

  let tabela = VAZIO;
  if (!ptab.invalido && ptab.valor !== null && Var !== null && C !== null) {
    tabela = indicadoresEm(ptab.valor, Var, C, F);
    memoria.push(
      { resultado: "Margem de contribuição no preço de tabela", formula: "MC = Ptab × (1 − Var) − C", valor: tabela.margemContribuicao!.toString() },
      { resultado: "Margem de contribuição % no preço de tabela", formula: "MC% = MC / Ptab", valor: tabela.margemContribuicaoPercentual!.toString() },
      { resultado: "Acréscimo sobre o custo", formula: "Acréscimo = Ptab / C − 1", valor: tabela.acrescimoSobreCusto!.toString() },
    );
    if (tabela.resultadoOperacional !== null) {
      memoria.push({
        resultado: "Resultado operacional estimado no preço de tabela",
        formula: "MO = MC − F × Ptab",
        valor: tabela.resultadoOperacional.toString(),
      });
    }
  }

  let alvo = VAZIO;
  if (precos.precoAlvoComercial !== null && Var !== null && C !== null) {
    alvo = indicadoresEm(precos.precoAlvoComercial, Var, C, F);
  }

  let diferencaAbsoluta: Decimal | null = null;
  let diferencaPercentual: Decimal | null = null;
  let reajusteNecessario: Decimal | null = null;
  if (tabela.preco !== null && precos.precoAlvoComercial !== null) {
    diferencaAbsoluta = tabela.preco.minus(precos.precoAlvoComercial);
    diferencaPercentual = diferencaAbsoluta.div(precos.precoAlvoComercial);
    memoria.push(
      { resultado: "Diferença para o preço-alvo", formula: "Δ = Ptab − Palvo comercial", valor: diferencaAbsoluta.toString() },
      { resultado: "Diferença % para o preço-alvo", formula: "Δ% = Δ / Palvo comercial", valor: diferencaPercentual.toString() },
    );
    // Ptab > 0 já validado: o denominador nunca é zero.
    if (tabela.preco.gt(0)) {
      reajusteNecessario = precos.precoAlvoComercial.minus(tabela.preco).div(tabela.preco);
      memoria.push({
        resultado: "Reajuste necessário para atingir o preço-alvo",
        formula: "Reajuste = (Palvo comercial − Ptab) / Ptab",
        valor: reajusteNecessario.toString(),
      });
    }
  }

  const classificacao = classificarPreco({
    margemContribuicao: tabela.margemContribuicao,
    resultadoOperacional: tabela.resultadoOperacional,
    preco: tabela.preco,
    precoAlvoComercial: precos.precoAlvoComercial,
  });

  const qTab = qualidadeDosCampos([ptab]);
  return {
    versaoMotor: precos.versaoMotor,
    precos,
    tabela,
    alvo,
    diferencaAbsoluta,
    diferencaPercentual,
    reajusteNecessario,
    sinalContribuicao: sinalContribuicao(tabela.margemContribuicao),
    classificacao,
    erros,
    memoria,
    indicadores: {
      tabelaContribuicao: juntarQualidade([qTab, precos.indicadores.contribuicao]),
      tabelaOperacional: juntarQualidade([qTab, precos.indicadores.operacional]),
      comparacaoMeta: juntarQualidade([qTab, precos.indicadores.alvo]),
    },
  };
}

function lerDecimalOuNulo(v: string | null): Decimal | null {
  if (v === null) return null;
  const l = lerDecimal(v);
  return l.ok ? l.valor : null;
}

/** Junta qualidades de várias partes: pior status, faltantes somados, inválida se qualquer parte for. */
export function juntarQualidade(partes: readonly Qualidade[]): Qualidade {
  return avaliarQualidade(
    partes.map((p) => p.status),
    [...new Set(partes.flatMap((p) => p.faltantes))],
    partes.some((p) => p.validadeMatematica === "invalida"),
  );
}

/**
 * Desconto equivalente a um preço negociado (seção 7.1): d = 1 − Pneg / Ptab.
 * O preço negociado precisa ter no máximo 2 casas, ser maior que zero e não
 * passar do preço de tabela. Com esse d, o preço cobrado é exatamente Pneg.
 */
export function descontoEquivalente(
  precoTabela: Dado,
  precoNegociado: string,
): { ok: true; desconto: string } | { ok: false; motivo: string } {
  const pt = lerDecimalOuNulo(precoTabela.status === "pendente" ? null : precoTabela.valor);
  if (pt === null || pt.lte(0)) return { ok: false, motivo: "Preço de tabela ausente ou inválido." };
  const l = lerDecimal(precoNegociado);
  if (!l.ok) return { ok: false, motivo: "Preço negociado inválido." };
  if (l.valor.decimalPlaces() > 2) return { ok: false, motivo: "O preço negociado pode ter no máximo 2 casas decimais." };
  if (l.valor.lte(0)) return { ok: false, motivo: "O preço negociado precisa ser maior que zero." };
  if (l.valor.gt(pt)) return { ok: false, motivo: "O preço negociado não pode ser maior que o preço de tabela." };
  return { ok: true, desconto: UM.minus(l.valor.div(pt)).toFixed() };
}

export interface CondicaoParaComparar {
  codigo: string;
  nome: string;
  /** G: taxa efetiva da condição. */
  taxa: Dado;
}

export interface LinhaComparacaoCondicao {
  codigo: string;
  nome: string;
  percentualVariavel: Dado;
  simulacao: ResultadoDesconto;
  /** MC desta condição − MC da condição de referência, no mesmo desconto. */
  diferencaReferencia: Decimal | null;
  ehReferencia: boolean;
}

/**
 * Compara condições de pagamento no mesmo desconto e com a mesma base de custo
 * (seção 7.4). A taxa G de cada condição já inclui a antecipação (H-01): nada
 * é somado em duplicidade.
 */
export function compararCondicoes(
  base: Omit<EntradasDesconto, "percentualVariavel" | "percentualVariavelTabela"> & Pick<EntradasPreco, "tributos" | "despesasVariaveis">,
  condicoes: readonly CondicaoParaComparar[],
  codigoReferencia: string | null,
): LinhaComparacaoCondicao[] {
  const linhas = condicoes.map((cond) => {
    const percentualVariavel = percentualVariavelDe({ tributos: base.tributos, despesasVariaveis: base.despesasVariaveis, condicaoPagamento: cond.taxa });
    const simulacao = simularDesconto({ ...base, percentualVariavel });
    return { codigo: cond.codigo, nome: cond.nome, percentualVariavel, simulacao, diferencaReferencia: null as Decimal | null, ehReferencia: cond.codigo === codigoReferencia };
  });
  const ref = linhas.find((l) => l.ehReferencia)?.simulacao.margemContribuicao ?? null;
  for (const l of linhas) {
    if (ref !== null && l.simulacao.margemContribuicao !== null) l.diferencaReferencia = l.simulacao.margemContribuicao.minus(ref);
  }
  return linhas;
}
