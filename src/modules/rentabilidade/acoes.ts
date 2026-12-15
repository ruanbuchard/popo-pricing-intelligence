"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { usuarioComPapel } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { lerFormularioCapital, lerFormularioInvestimento } from "./formulario";

export interface EstadoForm {
  erro?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
}

const PAPEIS = ["admin", "gestor"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROTAS = { capital: "/inteligencia/rentabilidade", investimento: "/inteligencia/investimentos" } as const;

function valoresDo(form: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, x] of form.entries()) if (typeof x === "string" && !k.startsWith("$")) v[k] = x;
  return v;
}

function mensagemDoBanco(codigo: string | undefined, mensagem: string): string {
  switch (codigo) {
    case "23505":
      return "Já existe um registro ativo com esse código, ou uma posição ativa para esse mês e momento. Arquive a anterior primeiro.";
    case "23514":
      return "O banco recusou um dos valores: confira limites e a relação entre valor em branco e qualidade Pendente.";
    case "42501":
      return "Seu perfil não tem permissão para esta operação.";
    case "P0001":
      return mensagem.replace(/[^\p{L}\p{N}\s.,:;()%-]/gu, "").slice(0, 200);
    default:
      return "Não foi possível salvar. Nada foi gravado. Tente de novo.";
  }
}

function concluir(rota: string, extra: string, mensagem: string, ancora: string): never {
  revalidatePath(rota);
  redirect(`${rota}?${extra}ok=${encodeURIComponent(mensagem)}#${ancora}`);
}

export async function salvarCapital(_e: EstadoForm, form: FormData): Promise<EstadoForm> {
  if (!(await usuarioComPapel(PAPEIS))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const l = lerFormularioCapital(form);
  if (!l.ok) return { erro: "Confira os campos destacados. Nada foi gravado.", erros: l.erros, valores: valoresDo(form) };
  const supabase = await createSupabaseServerClient();
  const { error } = l.id ? await supabase.from("capital_operacional").update(l.dados).eq("id", l.id) : await supabase.from("capital_operacional").insert(l.dados);
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  const projecao = form.get("projecao");
  const extra = typeof projecao === "string" && UUID.test(projecao) ? `projecao=${projecao}&` : "";
  concluir(ROTAS.capital, extra, l.id ? "Capital operacional atualizado." : "Capital operacional registrado.", "capital");
}

export async function salvarInvestimento(_e: EstadoForm, form: FormData): Promise<EstadoForm> {
  if (!(await usuarioComPapel(PAPEIS))) return { erro: "Seu perfil não tem permissão para esta operação." };
  const l = lerFormularioInvestimento(form);
  if (!l.ok) return { erro: "Confira os campos destacados. Nada foi gravado.", erros: l.erros, valores: valoresDo(form) };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("salvar_investimento", { p_projeto: l.dados, p_fluxos: l.fluxos ?? [] });
  if (error) return { erro: mensagemDoBanco(error.code, error.message), valores: valoresDo(form) };
  concluir(ROTAS.investimento, `projeto=${String(data)}&`, l.id ? "Investimento atualizado." : "Investimento cadastrado.", "indicadores");
}

export async function arquivar(tipo: "capital" | "investimento", id: string, ativo: boolean): Promise<void> {
  const rota = ROTAS[tipo];
  if (!UUID.test(id) || !(await usuarioComPapel(PAPEIS))) redirect(`${rota}?erro=${encodeURIComponent("Sem permissão.")}`);
  const supabase = await createSupabaseServerClient();
  const tabela = tipo === "capital" ? "capital_operacional" : "investimentos";
  const { error } = await supabase.from(tabela).update({ ativo }).eq("id", id);
  if (error) redirect(`${rota}?erro=${encodeURIComponent(mensagemDoBanco(error.code, error.message))}`);
  revalidatePath(rota);
  redirect(`${rota}?ok=${encodeURIComponent(ativo ? "Registro reativado." : "Registro arquivado. Ele continua no histórico e pode ser reativado.")}#${tipo === "capital" ? "capital" : "projetos"}`);
}
