import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModeloImportavel } from "@/modules/importacao/modelos";
import type { Contexto, Existente, LinhaValidada } from "@/modules/importacao/validacao";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Linha = Record<string, any>;

async function ler(q: PromiseLike<{ data: Linha[] | null; error: { message: string } | null }>): Promise<Linha[]> {
  const { data, error } = await q;
  if (error) throw new Error(`Leitura para importação falhou: ${error.message}`);
  return data ?? [];
}

const texto = (v: unknown) => (v === null || v === undefined ? null : String(v));
const codigoProduto = (r: Linha) => String((Array.isArray(r.produtos) ? r.produtos[0] : r.produtos)?.codigo ?? "");

/** O que já existe no banco (sob RLS) para reconhecer existentes, sobreposições e referências. */
export async function carregarContextoImportacao(client: SupabaseClient, modelo: ModeloImportavel): Promise<Contexto> {
  const [fornecedores, produtos] = await Promise.all([ler(client.from("fornecedores").select("codigo, ativo")), ler(client.from("produtos").select("codigo, ativo"))]);
  let existentes: Existente[] = [];
  switch (modelo) {
    case "fornecedores":
      existentes = fornecedores.map((r) => ({ chave: String(r.codigo) }));
      break;
    case "produtos":
      existentes = produtos.map((r) => ({ chave: String(r.codigo) }));
      break;
    case "custos_aquisicao":
    case "custos_reposicao":
      existentes = (await ler(client.from(modelo).select("vigencia_inicio, custo_unitario, produtos(codigo)"))).map((r) => ({ chave: codigoProduto(r), inicio: r.vigencia_inicio, valor: texto(r.custo_unitario) }));
      break;
    case "precos_tabela":
      existentes = (await ler(client.from("precos_tabela").select("vigencia_inicio, vigencia_fim, preco, produtos(codigo)"))).map((r) => ({ chave: codigoProduto(r), inicio: r.vigencia_inicio, fim: r.vigencia_fim, valor: texto(r.preco) }));
      break;
    case "despesas_fixas":
      existentes = (await ler(client.from("despesas_fixas").select("categoria, vigencia_inicio, vigencia_fim, valor_mensal"))).map((r) => ({ chave: String(r.categoria), inicio: r.vigencia_inicio, fim: r.vigencia_fim, valor: texto(r.valor_mensal) }));
      break;
    case "despesas_variaveis":
    case "tributos_venda":
      existentes = (await ler(client.from(modelo).select("nome, vigencia_inicio, vigencia_fim, taxa"))).map((r) => ({ chave: String(r.nome), inicio: r.vigencia_inicio, fim: r.vigencia_fim, valor: texto(r.taxa) }));
      break;
    case "despesas_variaveis_unitarias":
      existentes = (await ler(client.from(modelo).select("nome, vigencia_inicio, vigencia_fim, valor_unitario"))).map((r) => ({ chave: String(r.nome), inicio: r.vigencia_inicio, fim: r.vigencia_fim, valor: texto(r.valor_unitario) }));
      break;
  }
  const inativos = (rs: Linha[]) => new Set(rs.filter((r) => r.ativo === false).map((r) => String(r.codigo)));
  return {
    fornecedores: new Set(fornecedores.map((r) => String(r.codigo))),
    produtos: new Set(produtos.map((r) => String(r.codigo))),
    existentes,
    inativos: { fornecedores: inativos(fornecedores), produtos: inativos(produtos) },
  };
}

export interface Importacao {
  id: string;
  modelo: ModeloImportavel;
  nome_arquivo: string;
  hash_arquivo: string;
  tamanho_bytes: number;
  status: "validada" | "confirmada" | "cancelada";
  total_linhas: number;
  novos: number;
  existentes: number;
  erros: number;
  linhas: LinhaValidada[];
  resultado: { gravados: number; jaExistiam: number; existentesNaPrevia: number; avisos?: string[] } | null;
  processado_em: string;
  confirmado_em: string | null;
  criado_por: string | null;
}

const COLS = "id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, status, total_linhas, novos, existentes, erros, resultado, processado_em, confirmado_em, criado_por";

export async function listarImportacoes(client: SupabaseClient): Promise<Omit<Importacao, "linhas">[]> {
  return (await ler(client.from("importacoes").select(COLS).order("processado_em", { ascending: false }).limit(20))) as Omit<Importacao, "linhas">[];
}

export async function carregarImportacao(client: SupabaseClient, id: string): Promise<Importacao | null> {
  const r = await ler(client.from("importacoes").select(`${COLS}, linhas`).eq("id", id).limit(1));
  return (r[0] as Importacao | undefined) ?? null;
}

export async function importacaoConfirmadaDoArquivo(client: SupabaseClient, modelo: ModeloImportavel, hash: string): Promise<{ id: string; confirmado_em: string } | null> {
  const r = await ler(client.from("importacoes").select("id, confirmado_em").eq("modelo", modelo).eq("hash_arquivo", hash).eq("status", "confirmada").limit(1));
  return (r[0] as { id: string; confirmado_em: string } | undefined) ?? null;
}
