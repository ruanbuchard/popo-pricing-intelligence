"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { usuarioComPapel } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { type ChaveEntidade, ENTIDADES } from "./entidades";
import { buscarPorId } from "./leitura";
import { validarCriacao, validarEdicao, validarEncerramento } from "./validacao";

export interface EstadoFormulario {
  erro?: string;
  erros?: Record<string, string>;
  /** Valores enviados, para o formulário não perder o que foi digitado. */
  valores?: Record<string, string>;
}

function valoresDo(form: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, x] of form.entries()) if (typeof x === "string" && !k.startsWith("$")) v[k] = x;
  return v;
}

const PAPEIS_ESCRITA = ["admin", "gestor"] as const;

/** Traduz erros do banco sem expor detalhes internos. */
function mensagemDoBanco(codigo: string | undefined, mensagem: string): string {
  switch (codigo) {
    case "23P01":
      return "Já existe um registro vigente nesse período. Encerre a vigência anterior antes de registrar o novo valor.";
    case "23505":
      return "Esse código já está cadastrado.";
    case "23514":
      return "O banco recusou o valor: confira os limites e a relação entre valor e status de qualidade.";
    case "23503":
      return "O item escolhido em uma das listas não existe mais.";
    case "42501":
      return "Seu perfil não tem permissão para esta operação.";
    case "P0001":
      return mensagem.replace(/[^\p{L}\p{N}\s.,:;()%-]/gu, "").slice(0, 200);
    default:
      return "Não foi possível salvar. Tente de novo.";
  }
}

function caminhoSeguro(caminho: string): string {
  return /^\/[a-z0-9/-]*$/.test(caminho) ? caminho : "/";
}

function concluir(caminho: string, mensagem: string): never {
  const destino = caminhoSeguro(caminho);
  revalidatePath(destino);
  redirect(`${destino}?ok=${encodeURIComponent(mensagem)}`);
}

export async function criarRegistro(chave: ChaveEntidade, caminho: string, _a: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  if (!(await usuarioComPapel(PAPEIS_ESCRITA))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const e = ENTIDADES[chave];
  if (!e) return { erro: "Cadastro desconhecido." };
  const v = validarCriacao(e, form);
  if (!v.ok) return { erro: "Confira os campos destacados.", erros: v.erros, valores: valoresDo(form) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(e.chave).insert(v.dados);
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(caminho, `${e.singular[0]!.toUpperCase()}${e.singular.slice(1)} registrado com sucesso.`);
}

export async function editarRegistro(chave: ChaveEntidade, caminho: string, id: string, _a: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  if (!(await usuarioComPapel(PAPEIS_ESCRITA))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const e = ENTIDADES[chave];
  if (!e || e.modo !== "cadastro") return { erro: "Este registro não pode ser editado. Registre um novo valor com vigência." };
  const v = validarEdicao(e, form);
  if (!v.ok) return { erro: "Confira os campos destacados.", erros: v.erros, valores: valoresDo(form) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(e.chave).update(v.dados).eq("id", id);
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(caminho, "Alterações salvas.");
}

export async function alternarAtivo(chave: ChaveEntidade, caminho: string, id: string, ativo: boolean): Promise<void> {
  if (!(await usuarioComPapel(PAPEIS_ESCRITA))) redirect(`${caminhoSeguro(caminho)}?erro=${encodeURIComponent("Sem permissão.")}`);
  const e = ENTIDADES[chave];
  if (!e || e.modo !== "cadastro") return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(e.chave).update({ ativo }).eq("id", id);
  if (error) redirect(`${caminhoSeguro(caminho)}?erro=${encodeURIComponent(mensagemDoBanco(error.code, error.message))}`);
  concluir(caminho, ativo ? "Registro reativado." : "Registro inativado. Ele continua no histórico.");
}

export async function encerrarVigencia(chave: ChaveEntidade, caminho: string, id: string, _a: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  if (!(await usuarioComPapel(PAPEIS_ESCRITA))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const e = ENTIDADES[chave];
  if (!e || e.modo !== "vigencia") return { erro: "Este registro não tem vigência para encerrar." };
  const supabase = await createSupabaseServerClient();
  const atual = await buscarPorId(supabase, chave, id);
  if (!atual) return { erro: "Registro não encontrado." };
  const v = validarEncerramento(form, String(atual.vigencia_inicio));
  if (!v.ok) return { erro: "Confira os campos destacados.", erros: v.erros, valores: valoresDo(form) };
  const { error } = await supabase.from(e.chave).update(v.dados).eq("id", id);
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(caminho, "Vigência encerrada. O valor continua no histórico.");
}
