import { z } from "zod";

/**
 * Variaveis de ambiente do servidor, validadas com Zod.
 * Nomes documentados em .env.example e SECURITY.md.
 *
 * AUD-07: variavel opcional vazia ("") conta como ausente. Assim uma linha
 * `OPENAI_API_KEY=` no painel da Railway nao derruba a aplicacao quando a IA
 * esta desligada.
 * AUD-08: a aplicacao publicada nao usa chave privilegiada do Supabase. Se
 * SUPABASE_SECRET_KEY estiver definida, a prontidao emite um aviso.
 */
const vazioComoAusente = (valor: unknown) =>
  typeof valor === "string" && valor.trim() === "" ? undefined : valor;

const textoOpcional = z.preprocess(vazioComoAusente, z.string().min(1).optional());

const booleanFromString = z.preprocess(
  vazioComoAusente,
  z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
);

export const serverEnvSchema = z.object({
  APP_ENV: z.enum(["development", "staging", "production"]),
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().min(1),
  OPENAI_API_KEY: textoOpcional,
  OPENAI_MODEL: textoOpcional,
  AI_ENABLED: booleanFromString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export type EnvCheck =
  | { ok: true; env: ServerEnv; avisos: string[] }
  | { ok: false; missingOrInvalid: string[] };

/** Valida um objeto de variaveis sem lancar erro (usado pela prontidao). */
export function checkServerEnv(
  source: Record<string, string | undefined> = process.env,
): EnvCheck {
  const parsed = serverEnvSchema.safeParse(source);
  if (parsed.success) {
    const env = parsed.data;
    if (env.AI_ENABLED) {
      const faltam = (["OPENAI_API_KEY", "OPENAI_MODEL"] as const).filter((nome) => !env[nome]);
      if (faltam.length > 0) return { ok: false, missingOrInvalid: [...faltam] };
    }
    const avisos: string[] = [];
    if (vazioComoAusente(source.SUPABASE_SECRET_KEY) !== undefined) {
      avisos.push(
        "SUPABASE_SECRET_KEY esta definida, mas a aplicacao nao a usa. Remova-a do ambiente publicado (menor privilegio).",
      );
    }
    return { ok: true, env, avisos };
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

/**
 * Identificador do projeto Supabase a partir da URL publica
 * (https://<projeto>.supabase.co). Nao e segredo: ja vai para o navegador.
 */
export function projetoSupabase(url: string): string | null {
  const host = new URL(url).hostname;
  const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(host);
  return match ? match[1]! : host === "127.0.0.1" || host === "localhost" ? "local" : null;
}
