import { connection } from "next/server";
import { versaoAplicacao } from "@/lib/versao";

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
      versao: versaoAplicacao(),
      verificadoEm: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
