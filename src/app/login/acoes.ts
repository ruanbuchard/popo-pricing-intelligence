"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface EstadoLogin {
  erro?: string;
  email?: string;
}

const Credenciais = z.object({
  email: z.email("Informe um e-mail válido.").max(200),
  senha: z.string().min(1, "Informe a senha.").max(200),
});

export async function entrar(_anterior: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get("email") ?? "").trim();
  const dados = Credenciais.safeParse({ email, senha: form.get("senha") });
  if (!dados.success) return { erro: dados.error.issues[0]?.message ?? "Dados inválidos.", email };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: dados.data.email, password: dados.data.senha });
  // Mensagem única para e-mail ou senha errados: não revela quais e-mails existem.
  if (error || !data.user) return { erro: "E-mail ou senha incorretos.", email };

  const { data: perfil } = await supabase.from("perfis").select("ativo").eq("usuario_id", data.user.id).maybeSingle();
  if (!perfil || !perfil.ativo) {
    await supabase.auth.signOut();
    return {
      erro: perfil ? "Seu acesso está desativado. Fale com o Administrador." : "Seu usuário ainda não tem perfil de acesso. Fale com o Administrador.",
      email,
    };
  }
  redirect("/");
}

export async function sair() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
