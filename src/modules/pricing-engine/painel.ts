import { type AnalisePreco, type ClassificacaoPreco, analisarPreco, juntarQualidade, percentualVariavelDe } from "./analise";
import { Decimal, lerDecimal } from "./decimal";
import { simularDesconto } from "./desconto";
import type { EntradasPreco } from "./precos";
import type { Dado, Qualidade } from "./qualidade";

/**
 * Fase 07: agregações do dashboard de inteligência financeira.
 *
 * Código puro. Cada produto passa pelo motor (analisarPreco e simularDesconto);
 * este módulo só CONTA e faz MÉDIAS ARITMÉTICAS SIMPLES dos resultados válidos.
 * Nada é ponderado por vendas (não há dados de volume) e nada ausente vira zero:
 * um produto cujo indicador não pôde ser calculado fica fora daquela média, e a
 * quantidade considerada é sempre informada.
 */

export interface ProdutoParaPainel {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  fornecedor: string | null;
  entradas: EntradasPreco & { precoTabela: Dado };
}

/** Descontos comparados no gráfico 03 (mesma base de custo e modalidade). */
export const DESCONTOS_PAINEL = ["0", "0.07", "0.10"] as const;

/** Ordem de risco usada no ranking (mais grave primeiro). Mutuamente exclusiva. */
export const ORDEM_RISCO: readonly ClassificacaoPreco[] = [
  "contribuicao_negativa",
  "contribuicao_nula",
  "contribuicao_insuficiente",
  "abaixo_meta",
  "dados_insuficientes",
  "atinge_meta",
];

/** Ordem da distribuição (gráfico 04), como pedida na especificação. */
export const ORDEM_DISTRIBUICAO: readonly ClassificacaoPreco[] = [
  "dados_insuficientes",
  "contribuicao_negativa",
  "contribuicao_nula",
  "contribuicao_insuficiente",
  "abaixo_meta",
  "atinge_meta",
];

export interface ResultadoProdutoPainel {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  fornecedor: string | null;
  analise: AnalisePreco;
  custo: Decimal | null;
  precoAtual: Decimal | null;
  equilibrioOperacional: Decimal | null;
  precoAlvo: Decimal | null;
  margemContribuicao: Decimal | null;
  margemContribuicaoPercentual: Decimal | null;
  resultadoOperacional: Decimal | null;
  reajusteNecessario: Decimal | null;
  classificacao: ClassificacaoPreco;
  abaixoEquilibrio: boolean | null;
  abaixoAlvo: boolean | null;
  /** Margem de contribuição % em cada desconto de DESCONTOS_PAINEL (null se não calculável). */
  margemPorDesconto: Array<Decimal | null>;
  faltantes: string[];
  qualidade: Qualidade;
}

export interface MediaPainel {
  valor: Decimal | null;
  /** Produtos considerados na média. */
  considerados: number;
  /** Produtos fora da média por não terem o indicador calculável. */
  excluidos: number;
  qualidade: Qualidade | null;
}

export interface AlertaPainel {
  tipo: "contribuicao_negativa" | "contribuicao_nula" | "abaixo_equilibrio" | "abaixo_alvo" | "dados_pendentes" | "parametro_ausente" | "parametro_invalido";
  gravidade: "critica" | "alta" | "media" | "informativa";
  titulo: string;
  descricao: string;
  produtos: string[];
}

export interface ResultadoPainel {
  produtos: ResultadoProdutoPainel[];
  indicadores: {
    produtosAtivos: number;
    produtosComPendencias: number;
    abaixoEquilibrio: { quantidade: number; avaliados: number };
    abaixoAlvo: { quantidade: number; avaliados: number };
    margemContribuicaoMedia: MediaPainel;
    reajusteMedio: MediaPainel;
  };
  distribuicao: Array<{ classificacao: ClassificacaoPreco; quantidade: number }>;
  descontos: {
    /** Mesmo conjunto de produtos em todos os cenários. */
    considerados: number;
    excluidos: number;
    cenarios: Array<{ desconto: string; margemContribuicaoMedia: Decimal | null }>;
  };
  alertas: AlertaPainel[];
}

function media(valores: readonly Decimal[]): Decimal | null {
  if (valores.length === 0) return null;
  return valores.reduce((s, v) => s.plus(v), new Decimal(0)).div(valores.length);
}

export function analisarProdutoPainel(p: ProdutoParaPainel): ResultadoProdutoPainel {
  const analise = analisarPreco(p.entradas);
  const Var = percentualVariavelDe(p.entradas);
  const t = analise.tabela;
  const alvo = analise.precos.precoAlvoComercial;
  const margemPorDesconto = DESCONTOS_PAINEL.map(
    (desconto) =>
      simularDesconto({
        precoTabela: p.entradas.precoTabela,
        custo: p.entradas.custo,
        percentualVariavel: Var,
        desconto,
        limiteVendedor: null,
      }).margemContribuicaoPercentual,
  );
  const faltantes = [...new Set(analise.indicadores.comparacaoMeta.faltantes)];
  return {
    id: p.id,
    codigo: p.codigo,
    nome: p.nome,
    categoria: p.categoria,
    fornecedor: p.fornecedor,
    analise,
    custo: lerValor(p.entradas.custo),
    precoAtual: t.preco,
    equilibrioOperacional: analise.precos.precoEquilibrioOperacional,
    precoAlvo: alvo,
    margemContribuicao: t.margemContribuicao,
    margemContribuicaoPercentual: t.margemContribuicaoPercentual,
    resultadoOperacional: t.resultadoOperacional,
    reajusteNecessario: analise.reajusteNecessario,
    classificacao: analise.classificacao,
    abaixoEquilibrio: t.resultadoOperacional === null ? null : t.resultadoOperacional.lt(0),
    abaixoAlvo: t.preco === null || alvo === null ? null : t.preco.lt(alvo),
    margemPorDesconto,
    faltantes,
    qualidade: analise.indicadores.comparacaoMeta,
  };
}

function lerValor(d: Dado): Decimal | null {
  if (d.valor === null) return null;
  const l = lerDecimal(d.valor);
  return l.ok ? l.valor : null;
}

const ROTULO_PARAMETRO: Array<[keyof EntradasPreco, string]> = [
  ["tributos", "Tributos sobre a venda (T)"],
  ["despesasVariaveis", "Despesas variáveis operacionais (V)"],
  ["condicaoPagamento", "Taxa da modalidade de recebimento (G)"],
  ["despesasFixasRateadas", "Rateio das despesas fixas (F)"],
  ["margemDesejada", "Margem operacional desejada (L)"],
];

/** Agrega os produtos ATIVOS já filtrados. */
export function montarPainel(produtos: readonly ProdutoParaPainel[]): ResultadoPainel {
  const res = produtos.map(analisarProdutoPainel);

  // Card 5: média aritmética simples da MC% no preço de tabela.
  const comMargem = res.filter((r) => r.margemContribuicaoPercentual !== null);
  const margemMedia: MediaPainel = {
    valor: media(comMargem.map((r) => r.margemContribuicaoPercentual!)),
    considerados: comMargem.length,
    excluidos: res.length - comMargem.length,
    qualidade: comMargem.length ? juntarQualidade(comMargem.map((r) => r.analise.indicadores.tabelaContribuicao)) : null,
  };
  // Card 6: só produtos abaixo do preço-alvo, com reajuste calculável.
  const abaixoAlvoComReajuste = res.filter((r) => r.abaixoAlvo === true && r.reajusteNecessario !== null);
  const reajusteMedio: MediaPainel = {
    valor: media(abaixoAlvoComReajuste.map((r) => r.reajusteNecessario!)),
    considerados: abaixoAlvoComReajuste.length,
    excluidos: res.filter((r) => r.abaixoAlvo === null).length,
    qualidade: abaixoAlvoComReajuste.length ? juntarQualidade(abaixoAlvoComReajuste.map((r) => r.qualidade)) : null,
  };

  // Gráfico 03: o MESMO conjunto em todos os cenários (só quem tem MC% nos três).
  const elegiveis = res.filter((r) => r.margemPorDesconto.every((m) => m !== null));
  const cenarios = DESCONTOS_PAINEL.map((desconto, i) => ({
    desconto,
    margemContribuicaoMedia: media(elegiveis.map((r) => r.margemPorDesconto[i]!)),
  }));

  const distribuicao = ORDEM_DISTRIBUICAO.map((classificacao) => ({ classificacao, quantidade: res.filter((r) => r.classificacao === classificacao).length }));

  return {
    produtos: res,
    indicadores: {
      produtosAtivos: res.length,
      produtosComPendencias: res.filter((r) => r.faltantes.length > 0).length,
      abaixoEquilibrio: { quantidade: res.filter((r) => r.abaixoEquilibrio === true).length, avaliados: res.filter((r) => r.abaixoEquilibrio !== null).length },
      abaixoAlvo: { quantidade: res.filter((r) => r.abaixoAlvo === true).length, avaliados: res.filter((r) => r.abaixoAlvo !== null).length },
      margemContribuicaoMedia: margemMedia,
      reajusteMedio,
    },
    distribuicao,
    descontos: { considerados: elegiveis.length, excluidos: res.length - elegiveis.length, cenarios },
    alertas: montarAlertas(res, produtos),
  };
}

/**
 * Alertas determinísticos, sem redundância: cada produto entra só no alerta da
 * sua situação MAIS GRAVE (negativa > nula > abaixo do equilíbrio > abaixo do
 * alvo). Dados pendentes e parâmetros ausentes são alertas à parte.
 */
function montarAlertas(res: readonly ResultadoProdutoPainel[], entradas: readonly ProdutoParaPainel[]): AlertaPainel[] {
  const alertas: AlertaPainel[] = [];
  const cod = (f: (r: ResultadoProdutoPainel) => boolean) => res.filter(f).map((r) => r.codigo);
  const add = (a: Omit<AlertaPainel, "produtos">, produtos: string[]) => {
    if (produtos.length) alertas.push({ ...a, produtos });
  };
  add({ tipo: "contribuicao_negativa", gravidade: "critica", titulo: "Contribuição negativa", descricao: "O preço atual não cobre o custo e as despesas variáveis: cada venda simulada reduz o resultado." }, cod((r) => r.classificacao === "contribuicao_negativa"));
  add({ tipo: "contribuicao_nula", gravidade: "critica", titulo: "Contribuição nula", descricao: "O preço atual só cobre custo e despesas variáveis; nada sobra para as despesas fixas." }, cod((r) => r.classificacao === "contribuicao_nula"));
  add({ tipo: "abaixo_equilibrio", gravidade: "alta", titulo: "Abaixo do equilíbrio operacional estimado", descricao: "A contribuição é positiva, mas não cobre o rateio estimado das despesas fixas." }, cod((r) => r.classificacao === "contribuicao_insuficiente"));
  add({ tipo: "abaixo_alvo", gravidade: "media", titulo: "Abaixo do preço-alvo", descricao: "Cobre o rateio estimado, mas não atinge a margem operacional desejada." }, cod((r) => r.classificacao === "abaixo_meta"));
  add({ tipo: "dados_pendentes", gravidade: "informativa", titulo: "Dados financeiros pendentes", descricao: "Falta informação para algum indicador. Nada foi tratado como zero: os indicadores que dependem do dado ficam em branco." }, cod((r) => r.faltantes.length > 0));

  // Parâmetros gerais (iguais para todos os produtos): um alerta por parâmetro, sem repetir por produto.
  const base = entradas[0]?.entradas;
  if (base) {
    for (const [chave, rotulo] of ROTULO_PARAMETRO) {
      const d = base[chave] as Dado | undefined;
      if (!d || d.valor === null) {
        alertas.push({ tipo: "parametro_ausente", gravidade: "alta", titulo: `Parâmetro ausente: ${rotulo}`, descricao: d?.motivo ?? "Sem valor vigente na data de referência.", produtos: [] });
      } else if (!lerDecimal(d.valor).ok) {
        alertas.push({ tipo: "parametro_invalido", gravidade: "alta", titulo: `Parâmetro inválido: ${rotulo}`, descricao: "O valor cadastrado não é um número decimal válido.", produtos: [] });
      }
    }
  }
  return alertas;
}

export type OrdemRanking = "risco" | "reajuste" | "menor_margem" | "maior_margem";

/** Ordena o ranking. Indicador ausente vai sempre para o fim (nunca vira zero). */
export function ordenarRanking(produtos: readonly ResultadoProdutoPainel[], ordem: OrdemRanking): ResultadoProdutoPainel[] {
  const nulosNoFim = (a: Decimal | null, b: Decimal | null, desc: boolean) => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return desc ? b.cmp(a) : a.cmp(b);
  };
  const copia = [...produtos];
  copia.sort((a, b) => {
    let r = 0;
    if (ordem === "risco") {
      r = ORDEM_RISCO.indexOf(a.classificacao) - ORDEM_RISCO.indexOf(b.classificacao);
      if (r === 0) r = nulosNoFim(a.resultadoOperacional, b.resultadoOperacional, false);
      if (r === 0) r = nulosNoFim(a.reajusteNecessario, b.reajusteNecessario, true);
    } else if (ordem === "reajuste") r = nulosNoFim(a.reajusteNecessario, b.reajusteNecessario, true);
    else if (ordem === "menor_margem") r = nulosNoFim(a.margemContribuicaoPercentual, b.margemContribuicaoPercentual, false);
    else r = nulosNoFim(a.margemContribuicaoPercentual, b.margemContribuicaoPercentual, true);
    return r !== 0 ? r : a.codigo.localeCompare(b.codigo);
  });
  return copia;
}
