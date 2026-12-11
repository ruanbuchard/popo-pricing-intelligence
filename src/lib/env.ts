import { z } from "zod";

/**
 * Variaveis de ambiente do servidor, validadas com Zod.
 * A aplicacao se recusa a funcionar com configuracao invalida, em vez de
 * falhar de forma silenciosa no meio de um calculo.
 * Nomes documentados em .env.example e SECURITY.md.
 */
const booleanFromString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

export const serverEnvSchema = z.object({
  APP_ENV: z.enum(["development", "staging", "production"]),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).optional(),
  AI_ENABLED: booleanFromString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export type EnvCheck =
  | { ok: true; env: ServerEnv }
  | { ok: false; missingOrInvalid: string[] };

/** Valida um objeto de variaveis sem lancar erro (usado pelo /api/health). */
export function checkServerEnv(
  source: Record<string, string | undefined> = process.env,
): EnvCheck {
  const parsed = serverEnvSchema.safeParse(source);
  if (parsed.success) {
    const env = parsed.data;
    if (env.AI_ENABLED && (!env.OPENAI_API_KEY || !env.OPENAI_MODEL)) {
      return { ok: false, missingOrInvalid: ["OPENAI_API_KEY", "OPENAI_MODEL"] };
    }
    return { ok: true, env };
  }
  const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
  return { ok: false, missingOrInvalid: names.sort() };
}

/** Le e valida as variaveis; lanca erro com a lista do que falta. */
export function getServerEnv(): ServerEnv {
  const result = checkServerEnv();
  if (!result.ok) {
    throw new Error(
      `Configuracao invalida. Verifique as variaveis: ${result.missingOrInvalid.join(", ")}`,
    );
  }
  return result.env;
}
