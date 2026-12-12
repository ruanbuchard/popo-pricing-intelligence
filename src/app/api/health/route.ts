import { connection } from "next/server";

/**
 * Disponibilidade (liveness, AUD-03): o processo esta no ar e respondendo.
 * Nao consulta banco nem servicos externos, para nao reiniciar a aplicacao
 * por causa de uma falha que nao e dela. Prontidao fica em /api/ready.
 */
export async function GET() {
  await connection();
  return Response.json(
    {
      status: "ok",
      versao: process.env.APP_VERSION ?? "dev",
      verificadoEm: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
