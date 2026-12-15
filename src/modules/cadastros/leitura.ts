import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { selecionarComTexto } from "@/modules/dados/numerico";
import { type ChaveEntidade, ENTIDADES, type Entidade, colunasNumericas, temVigencia } from "./entidades";

export type Linha = Record<string, unknown> & { id: string };

function colunasTexto(e: Entidade): string[] {
  const numericas = new Set(colunasNumericas(e));
  const cols = ["id", ...e.campos.map((c) => c.nome).filter((n) => !numericas.has(n)), "criado_em", "atualizado_em"];
  if (e.modo === "cadastro") cols.push("ativo");
  if (e.qualidade) cols.push("status_dado", "origem", "data_referencia", "responsavel", "observacoes");
  if (temVigencia(e)) cols.push("vigencia_inicio");
  if (e.modo === "vigencia") cols.push("vigencia_fim");
  if (e.modo === "historico") cols.push("corrige_id");
  return [...new Set(cols)];
}

/** Lê os registros com a sessão do usuário (RLS) e números como texto (REV-04). */
export async function listar(client: SupabaseClient, chave: ChaveEntidade): Promise<Linha[]> {
  const e = ENTIDADES[chave];
  let q = client.from(e.chave).select(selecionarComTexto(colunasNumericas(e), colunasTexto(e)));
  for (const o of e.ordenarPor) q = q.order(o.coluna, { ascending: o.crescente });
  const { data, error } = await q.limit(500);
  if (error) throw new Error(`Não foi possível ler ${e.titulo.toLowerCase()}.`);
  return (data ?? []) as unknown as Linha[];
}

export async function buscarPorId(client: SupabaseClient, chave: ChaveEntidade, id: string): Promise<Linha | null> {
  const e = ENTIDADES[chave];
  const { data } = await client.from(e.chave).select(selecionarComTexto(colunasNumericas(e), colunasTexto(e))).eq("id", id).maybeSingle();
  return (data as unknown as Linha | null) ?? null;
}

export interface Opcao {
  valor: string;
  rotulo: string;
  ativo: boolean;
}

/** Opções das listas de referência (fornecedores, baterias, categorias). */
export async function opcoesDeReferencia(client: SupabaseClient, chave: ChaveEntidade): Promise<Opcao[]> {
  const e = ENTIDADES[chave];
  const linhas = await listar(client, chave);
  return linhas.map((l) => ({ valor: l.id, rotulo: e.rotuloRegistro ? e.rotuloRegistro(l) : l.id, ativo: l.ativo !== false }));
}
