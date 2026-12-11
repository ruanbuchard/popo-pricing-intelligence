import { connection } from "next/server";
import { checkServerEnv } from "@/lib/env";

/**
 * Verificacao de saude usada pela Railway antes de liberar uma nova versao
 * e pelo pipeline depois do deploy. Nao expoe valores de configuracao.
 */
export async function GET() {
  await connection();
  const env = checkServerEnv();
  const body = {
    status: env.ok ? "ok" : "erro",
    ambiente: env.ok ? env.env.APP_ENV : "desconhecido",
    versao: process.env.APP_VERSION ?? "dev",
    verificadoEm: new Date().toISOString(),
    ...(env.ok ? {} : { configuracaoPendente: env.missingOrInvalid }),
  };
  return Response.json(body, {
    status: env.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
