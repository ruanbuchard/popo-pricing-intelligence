import { connection } from "next/server";
import { checkServerEnv } from "@/lib/env";
import { verificarProntidao } from "@/lib/prontidao";

/**
 * Prontidao (readiness, AUD-03): configuracao valida e Supabase acessivel.
 * Usada pela Railway antes de liberar uma versao nova e pelo pipeline depois
 * do deploy. Nao expoe valores de configuracao nem detalhes de erro.
 */
export async function GET() {
  await connection();
  const prontidao = await verificarProntidao(checkServerEnv());
  return Response.json(prontidao, {
    status: prontidao.status === "pronto" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
