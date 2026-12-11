import { createBrowserClient } from "@supabase/ssr";

/** Cliente do Supabase no navegador. Somente chave publicavel, protegida pela RLS. */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Configuracao publica do Supabase ausente.");
  }
  return createBrowserClient(url, key);
}
