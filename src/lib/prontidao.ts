import { type EnvCheck, projetoSupabase } from "@/lib/env";
import { versaoAplicacao } from "./versao";

/**
 * Verificacao de prontidao (AUD-03): a aplicacao esta configurada e consegue
 * falar com o Supabase? A OpenAI nao entra no status: sem IA, a parte
 * financeira continua funcionando (ADR 0009).
 */
export type EstadoDependencia = "ok" | "indisponivel" | "tempo_esgotado" | "nao_verificado";

export interface Prontidao {
  status: "pronto" | "nao_pronto";
  ambiente: string;
  versao: string;
  verificadoEm: string;
  supabaseProjeto: string | null;
  dependencias: { configuracao: "ok" | "invalida"; supabase: EstadoDependencia };
  ia: "desativada" | "configurada";
  configuracaoPendente?: string[];
  avisos?: string[];
}

export const TEMPO_LIMITE_SUPABASE_MS = 3000;

/**
 * Consulta o endpoint publico de saude do Supabase Auth com a chave publicavel.
 * Nunca devolve mensagens de erro, cabecalhos ou corpo da resposta, para nao
 * expor detalhes de infraestrutura.
 */
export async function verificarSupabase(
  url: string,
  chavePublicavel: string,
  fetchImpl: typeof fetch = fetch,
  tempoLimiteMs = TEMPO_LIMITE_SUPABASE_MS,
): Promise<EstadoDependencia> {
  try {
    const resposta = await fetchImpl(new URL("/auth/v1/health", url), {
      headers: { apikey: chavePublicavel },
      signal: AbortSignal.timeout(tempoLimiteMs),
      cache: "no-store",
    });
    return resposta.ok ? "ok" : "indisponivel";
  } catch (erro) {
    const nome = erro instanceof Error ? erro.name : "";
    return nome === "TimeoutError" || nome === "AbortError" ? "tempo_esgotado" : "indisponivel";
  }
}

export async function verificarProntidao(
  envCheck: EnvCheck,
  fetchImpl: typeof fetch = fetch,
  agora: Date = new Date(),
): Promise<Prontidao> {
  const base = {
    versao: versaoAplicacao(),
    verificadoEm: agora.toISOString(),
  };
  if (!envCheck.ok) {
    return {
      ...base,
      status: "nao_pronto",
      ambiente: "desconhecido",
      supabaseProjeto: null,
      dependencias: { configuracao: "invalida", supabase: "nao_verificado" },
      ia: "desativada",
      configuracaoPendente: envCheck.missingOrInvalid,
    };
  }
  const { env, avisos } = envCheck;
  const supabase = await verificarSupabase(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    fetchImpl,
  );
  return {
    ...base,
    status: supabase === "ok" ? "pronto" : "nao_pronto",
    ambiente: env.APP_ENV,
    supabaseProjeto: projetoSupabase(env.NEXT_PUBLIC_SUPABASE_URL),
    dependencias: { configuracao: "ok", supabase },
    ia: env.AI_ENABLED ? "configurada" : "desativada",
    ...(avisos.length > 0 ? { avisos } : {}),
  };
}
