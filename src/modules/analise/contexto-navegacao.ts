/**
 * Navegação entre Precificação, Simulador e Dashboard sem perder o contexto.
 * Só monta endereços e resolve a bateria pedida na URL: não calcula nada.
 */
import type { ProdutoResumo } from "./precificacao";

export interface ContextoAnalise {
  produtoId?: string | null;
  data?: string;
  base?: string;
  condicao?: string;
}

export type DestinoAnalise = "precificacao" | "simulador";

/** Endereço da tela de destino com o mesmo produto, data, base de custo e modalidade. */
export function hrefAnalise(destino: DestinoAnalise, c: ContextoAnalise): string {
  const q = new URLSearchParams();
  if (c.produtoId) q.set("produto", c.produtoId);
  if (c.data) q.set("data", c.data);
  if (c.base) q.set("base", c.base);
  if (c.condicao) q.set("condicao", c.condicao);
  const s = q.toString();
  return `/inteligencia/${destino}${s ? `?${s}` : ""}`;
}

export interface AvisoProduto {
  tom: "atencao" | "negativo";
  titulo: string;
  texto: string;
}

export interface ProdutoResolvido {
  /** Bateria a analisar; null quando a pedida não pode ser usada. */
  produtoId: string | null;
  aviso: AvisoProduto | null;
}

/**
 * Decide qual bateria mostrar.
 * - Sem bateria na URL: a primeira ativa (comportamento de entrada da tela).
 * - Bateria pedida inválida ou inexistente (ou sem permissão de leitura): nenhuma é
 *   escolhida no lugar dela; a tela pede uma escolha explícita.
 * - Bateria inativa: é analisada, com aviso.
 */
export function resolverProduto(produtoNaUrl: string, produtoValido: string | null, produtos: ProdutoResumo[]): ProdutoResolvido {
  if (produtoNaUrl === "") {
    const padrao = produtos.find((p) => p.ativo)?.id ?? produtos[0]?.id ?? null;
    return { produtoId: padrao, aviso: null };
  }
  if (produtoValido === null) {
    return {
      produtoId: null,
      aviso: { tom: "negativo", titulo: "Endereço com bateria inválida", texto: "O identificador da bateria no endereço não é válido. Escolha uma bateria na lista para continuar." },
    };
  }
  const p = produtos.find((x) => x.id === produtoValido);
  if (!p) {
    return {
      produtoId: null,
      aviso: { tom: "negativo", titulo: "Bateria não encontrada", texto: "A bateria do endereço não existe ou você não tem acesso a ela. Nenhuma outra foi escolhida no lugar: escolha uma bateria na lista." },
    };
  }
  if (!p.ativo) {
    return {
      produtoId: p.id,
      aviso: { tom: "atencao", titulo: `${p.codigo} está inativa`, texto: "A análise usa os dados cadastrados, mas a bateria não aparece mais nos indicadores do dashboard." },
    };
  }
  return { produtoId: p.id, aviso: null };
}

/**
 * Mensagem de erro para a tela: orienta o usuário sem expor detalhes técnicos.
 * O detalhe vai apenas para o log do servidor.
 */
export function mensagemErroSegura(contexto: string, e: unknown): string {
  console.error(`[${contexto}]`, e);
  return "Não foi possível concluir o cálculo agora. Tente de novo em instantes. Se continuar, confira em Configurações financeiras se há parâmetros vigentes na data de referência.";
}
