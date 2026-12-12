import pacote from "../../package.json";

/**
 * Versao exibida em /api/health e /api/ready. Vem do package.json no build,
 * para que o deploy mostre qual release esta no ar. APP_VERSION, se definida
 * no ambiente, tem prioridade.
 */
export function versaoAplicacao(
  env: Record<string, string | undefined> = process.env,
): string {
  const doAmbiente = env.APP_VERSION?.trim();
  return doAmbiente ? doAmbiente : pacote.version;
}
