/**
 * UX-2: navegação do dashboard (abas, filtro do ranking e qualidade predominante).
 * Só organiza a apresentação: nenhum indicador é recalculado aqui.
 */
import type { ClassificacaoPreco } from "@/modules/pricing-engine";
import type { ProdutoPainelTexto } from "./painel";
import type { Busca } from "./parametros-url";

export type AbaPainel = "executiva" | "custos";

const um = (b: Busca, k: string): string => {
  const v = b[k];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
};

/** Parâmetros que só existem na aba de custos: links antigos com eles continuam abrindo a mesma visão. */
const PARAMETROS_CUSTOS = ["data", "condicao", "base", "categoria", "fornecedor", "ordem", "filtro"] as const;

export function lerAba(b: Busca): AbaPainel {
  const aba = um(b, "aba");
  if (aba === "executiva" || aba === "custos") return aba;
  return PARAMETROS_CUSTOS.some((k) => um(b, k) !== "") ? "custos" : "executiva";
}

const SITUACOES: readonly ClassificacaoPreco[] = [
  "contribuicao_negativa",
  "contribuicao_nula",
  "contribuicao_insuficiente",
  "abaixo_meta",
  "atinge_meta",
  "dados_insuficientes",
];

export interface FiltroRanking {
  rotulo: string;
  /** true: cada bateria cabe em uma única situação. false: indicador que se sobrepõe a outros. */
  exclusivo: boolean;
  aplica: (p: ProdutoPainelTexto) => boolean;
}

/** Mesmas regras de `montarPainel` (pricing-engine/painel.ts): o filtro mostra exatamente as baterias contadas. */
export const FILTROS_RANKING: Record<string, FiltroRanking> = {
  abaixo_equilibrio: { rotulo: "abaixo do equilíbrio operacional estimado", exclusivo: false, aplica: (p) => p.abaixoEquilibrio === true },
  abaixo_alvo: { rotulo: "abaixo do preço-alvo", exclusivo: false, aplica: (p) => p.abaixoAlvo === true },
  pendentes: { rotulo: "com dados financeiros pendentes", exclusivo: false, aplica: (p) => p.faltantes.length > 0 },
  margem: { rotulo: "com margem de contribuição calculável", exclusivo: false, aplica: (p) => p.margemContribuicaoPercentual !== null },
  ...Object.fromEntries(
    SITUACOES.map((c) => [`situacao_${c}`, { rotulo: `na situação selecionada`, exclusivo: true, aplica: (p: ProdutoPainelTexto) => p.classificacao === c }]),
  ),
};

export function lerFiltroRanking(b: Busca): string | undefined {
  const f = um(b, "filtro");
  return Object.hasOwn(FILTROS_RANKING, f) ? f : undefined;
}

export function filtrarRanking(produtos: ProdutoPainelTexto[], filtro: string | undefined): ProdutoPainelTexto[] {
  const f = filtro ? FILTROS_RANKING[filtro] : undefined;
  return f ? produtos.filter(f.aplica) : produtos;
}

/**
 * Status de qualidade mais frequente. Só é usado para esconder o selo repetido das linhas
 * que têm esse status; linhas diferentes (e qualquer "pendente") continuam identificadas.
 * Empate ou lista vazia: null (todos os selos aparecem).
 */
export function qualidadePredominante(status: readonly string[]): string | null {
  const contagem = new Map<string, number>();
  for (const s of status) contagem.set(s, (contagem.get(s) ?? 0) + 1);
  const ordenado = [...contagem.entries()].sort((a, b) => b[1] - a[1]);
  if (ordenado.length === 0) return null;
  if (ordenado.length > 1 && ordenado[0]![1] === ordenado[1]![1]) return null;
  return ordenado[0]![0] === "pendente" ? null : ordenado[0]![0];
}

/**
 * UX-3 (1.1 e 1.3): qual projeção a visão executiva abre.
 * - Pedido explícito: só ele. Se não existir, nada é escolhido no lugar ("nao_encontrada").
 * - Sem pedido: a do mês corrente. Sem projeção nesse mês, nada é escolhido ("sem_mes_corrente");
 *   nunca uma projeção futura ou de outro mês automaticamente.
 */
export type EscolhaProjecao =
  | { id: string; situacao: "pedida" | "mes_corrente" }
  | { id: null; situacao: "nao_encontrada" | "sem_mes_corrente" | "sem_projecoes" };

export function escolherProjecao(projecoes: ReadonlyArray<{ id: string; competencia: string }>, pedido: string, hoje: string): EscolhaProjecao {
  if (projecoes.length === 0) return { id: null, situacao: "sem_projecoes" };
  if (pedido !== "") {
    const p = projecoes.find((x) => x.id.toLowerCase() === pedido.toLowerCase());
    return p ? { id: p.id, situacao: "pedida" } : { id: null, situacao: "nao_encontrada" };
  }
  const mes = hoje.slice(0, 7);
  const doMes = projecoes.find((x) => x.competencia.slice(0, 7) === mes);
  return doMes ? { id: doMes.id, situacao: "mes_corrente" } : { id: null, situacao: "sem_mes_corrente" };
}

export function projecaoPedida(b: Busca): string {
  return um(b, "projecao");
}
