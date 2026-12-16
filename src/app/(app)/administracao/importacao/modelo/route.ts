import { usuarioComPapel } from "@/lib/auth";
import { gerarModeloImportacao, VERSAO_MODELO } from "@/modules/importacao/planilha-modelo";

/** Download do modelo Excel (sem macros, sem fórmulas, exemplos fictícios). */
export async function GET(): Promise<Response> {
  const usuario = await usuarioComPapel(["admin", "gestor"]);
  if (!usuario) return new Response("Acesso restrito.", { status: 403 });
  const bytes = gerarModeloImportacao();
  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="popo-modelo-importacao-${VERSAO_MODELO}.xlsx"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
