"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { usuarioComPapel } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { lerDuplicacao, lerFormularioProjecao } from "./formulario";

export interface EstadoProjecao {
  erro?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
}

const PAPEIS = ["admin", "gestor"] as const;
const CAMINHO = "/inteligencia/dre";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function valoresDo(form: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, x] of form.entries()) if (typeof x === "string" && !k.startsWith("$")) v[k] = x;
  return v;
}

/** Traduz erros do banco sem expor detalhes internos. */
function mensagemDoBanco(codigo: string | undefined, mensagem: string): string {
  switch (codigo) {
    case "23505":
      return "Esse código de projeção já está cadastrado.";
    case "23514":
      return "O banco recusou um dos valores: confira quantidades, percentuais e limites.";
    case "23503":
      return "Uma das baterias escolhidas não existe mais.";
    case "42501":
      return "Seu perfil não tem permissão para esta operação.";
    case "P0001":
      return mensagem.replace(/[^\p{L}\p{N}\s.,:;()%-]/gu, "").slice(0, 200);
    default:
      return "Não foi possível salvar a projeção. Nada foi gravado. Tente de novo.";
  }
}

function concluir(id: string, mensagem: string): never {
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?projecao=${id}&ok=${encodeURIComponent(mensagem)}#cadastro-projecoes`);
}

/** Grava cabeçalho, produtos e modalidades em uma única transação (função `salvar_projecao`). */
export async function salvarProjecao(_e: EstadoProjecao, form: FormData): Promise<EstadoProjecao> {
  if (!(await usuarioComPapel(PAPEIS))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const supabase = await createSupabaseServerClient();
  const [{ data: produtos, error: ep }, { data: condicoes, error: ec }] = await Promise.all([
    supabase.from("produtos").select("id").eq("ativo", true),
    supabase.from("condicoes_pagamento").select("codigo"),
  ]);
  if (ep || ec) return { erro: "Não foi possível carregar baterias e modalidades. Tente de novo.", valores: valoresDo(form) };
  const codigos = [...new Set((condicoes ?? []).map((c) => String(c.codigo)))];
  const l = lerFormularioProjecao(form, (produtos ?? []).map((p) => String(p.id)), codigos);
  if (!l.ok) return { erro: "Confira os campos destacados. Nada foi gravado.", erros: l.erros, valores: valoresDo(form) };
  const { data, error } = await supabase.rpc("salvar_projecao", {
    p_cabecalho: l.dados.cabecalho,
    p_itens: l.dados.itens,
    p_modalidades: l.dados.modalidades,
  });
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(String(data), l.dados.cabecalho.id ? "Projeção atualizada." : "Projeção cadastrada.");
}

export async function duplicarProjecao(_e: EstadoProjecao, form: FormData): Promise<EstadoProjecao> {
  if (!(await usuarioComPapel(PAPEIS))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const l = lerDuplicacao(form);
  if (!l.ok) return { erro: l.erro, valores: valoresDo(form) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("duplicar_projecao", { p_origem: l.origem, p_codigo: l.codigo, p_nome: l.nome, p_competencia: l.competencia });
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(String(data), "Cenário duplicado. Ajuste as premissas do novo cenário.");
}

/** Arquiva (ativo = false) ou reativa. Nunca apaga: o histórico e a auditoria continuam. */
export async function arquivarProjecao(id: string, ativo: boolean): Promise<void> {
  if (!UUID.test(id) || !(await usuarioComPapel(PAPEIS))) redirect(`${CAMINHO}?erro=${encodeURIComponent("Sem permissão.")}`);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("projecoes_resultado").update({ ativo }).eq("id", id);
  if (error) redirect(`${CAMINHO}?erro=${encodeURIComponent(mensagemDoBanco(error.code, error.message))}#cadastro-projecoes`);
  revalidatePath(CAMINHO);
  redirect(`${CAMINHO}?ok=${encodeURIComponent(ativo ? "Projeção reativada." : "Projeção arquivada. Ela continua no histórico e pode ser reativada.")}#cadastro-projecoes`);
}
