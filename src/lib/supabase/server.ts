import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getServerEnv } from "@/lib/env";

/**
 * Cliente do Supabase no servidor com a sessao do usuario logado.
 * Usa a chave publicavel: toda consulta passa pela RLS (Fase 02).
 */
export async function createSupabaseServerClient() {
  // cookies() primeiro: marca a renderizacao como dinamica antes de ler a
  // configuracao, para o build nao tentar pre-renderizar telas autenticadas.
  // connection(): o cliente do Supabase le o relogio (validade do token), o que
  // so pode acontecer no momento da requisicao, nunca na pre-renderizacao.
  await connection();
  const cookieStore = await cookies();
  const env = getServerEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Chamado a partir de um Server Component: a renovacao da sessao
          // fica a cargo do proxy de autenticacao (Fase 05).
        }
      },
    },
  });
}
