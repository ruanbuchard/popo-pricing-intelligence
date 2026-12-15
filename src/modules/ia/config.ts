/**
 * Fase 08: configuração do analista de IA.
 * Lida só no servidor. A chave nunca sai deste módulo nem vai para logs.
 */
import { type ServerEnv, checkServerEnv } from "@/lib/env";

export const PADROES = {
  maxTokensSaida: 4000,
  timeoutMs: 60000,
  limiteUsuarioHora: 20,
  limiteGlobalDia: 150,
  esforco: "low",
} as const;

export type EsforcoRaciocinio = "none" | "low" | "medium" | "high";

export interface ConfigIA {
  provedor: "openai" | "mock";
  modelo: string;
  chave: string | null;
  maxTokensSaida: number;
  timeoutMs: number;
  limiteUsuarioHora: number;
  limiteGlobalDia: number;
  esforco: EsforcoRaciocinio;
  ambiente: ServerEnv["APP_ENV"];
}

export type EstadoIA = { ativa: true; config: ConfigIA } | { ativa: false; motivo: string };

/** Decide se a IA pode ser usada neste ambiente. Nunca lança erro: sem IA o sistema segue funcionando. */
export function estadoIA(source: Record<string, string | undefined> = process.env): EstadoIA {
  const r = checkServerEnv(source);
  if (!r.ok) {
    return { ativa: false, motivo: "O analista de IA não está configurado neste ambiente." };
  }
  const env = r.env;
  if (!env.AI_ENABLED) return { ativa: false, motivo: "O analista de IA está desativado neste ambiente." };
  if (env.APP_ENV === "production" && !env.AI_PRODUCAO_AUTORIZADA) {
    return { ativa: false, motivo: "O analista de IA não está autorizado em produção." };
  }
  if (env.AI_PROVEDOR === "mock" && env.APP_ENV !== "development") {
    return { ativa: false, motivo: "Provedor simulado só é permitido em desenvolvimento." };
  }
  const provedor = env.AI_PROVEDOR;
  if (provedor === "openai" && (!env.OPENAI_API_KEY || !env.OPENAI_MODEL)) {
    return { ativa: false, motivo: "O analista de IA não está configurado neste ambiente." };
  }
  return {
    ativa: true,
    config: {
      provedor,
      modelo: env.OPENAI_MODEL ?? "mock",
      chave: provedor === "openai" ? env.OPENAI_API_KEY! : null,
      maxTokensSaida: env.AI_MAX_OUTPUT_TOKENS ?? PADROES.maxTokensSaida,
      timeoutMs: env.AI_TIMEOUT_MS ?? PADROES.timeoutMs,
      limiteUsuarioHora: env.AI_LIMITE_USUARIO_HORA ?? PADROES.limiteUsuarioHora,
      limiteGlobalDia: env.AI_LIMITE_GLOBAL_DIA ?? PADROES.limiteGlobalDia,
      esforco: env.AI_REASONING_EFFORT ?? PADROES.esforco,
      ambiente: env.APP_ENV,
    },
  };
}
