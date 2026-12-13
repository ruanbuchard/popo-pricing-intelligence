import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type Papel = "admin" | "gestor" | "vendedor";

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: "Administrador",
  gestor: "Gestor",
  vendedor: "Vendedor",
};

export interface UsuarioAtual {
  id: string;
  email: string;
  nome: string;
  papel: Papel;
}

export type SituacaoSessao =
  | { tipo: "anonimo" }
  | { tipo: "sem_perfil"; email: string }
  | { tipo: "inativo"; email: string }
  | { tipo: "ativo"; usuario: UsuarioAtual };

/**
 * Lê a sessão no servidor e confere o perfil no banco (RN-A04).
 * `getUser()` valida o token no Supabase Auth; nunca confiamos só no cookie.
 * O perfil é lido com RLS: cada usuário só enxerga o próprio.
 */
export const obterSessao = cache(async (): Promise<SituacaoSessao> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { tipo: "anonimo" };
  const email = data.user.email ?? "";
  const { data: perfil } = await supabase
    .from("perfis")
    .select("nome,papel,ativo")
    .eq("usuario_id", data.user.id)
    .maybeSingle();
  if (!perfil) return { tipo: "sem_perfil", email };
  if (!perfil.ativo) return { tipo: "inativo", email };
  return { tipo: "ativo", usuario: { id: data.user.id, email, nome: perfil.nome as string, papel: perfil.papel as Papel } };
});

/** Exige usuário ativo; caso contrário, volta ao login com o motivo. */
export async function exigirUsuario(): Promise<UsuarioAtual> {
  const s = await obterSessao();
  if (s.tipo === "ativo") return s.usuario;
  if (s.tipo === "anonimo") redirect("/login");
  redirect(`/login?erro=${s.tipo}`);
}

export function podeVerFinanceiro(papel: Papel): boolean {
  return papel === "admin" || papel === "gestor";
}

/** Para Server Actions: devolve o usuário se ele tiver um dos papéis, ou null. */
export async function usuarioComPapel(papeis: readonly Papel[]): Promise<UsuarioAtual | null> {
  const s = await obterSessao();
  return s.tipo === "ativo" && papeis.includes(s.usuario.papel) ? s.usuario : null;
}
