import { describe, expect, it } from "vitest";
import { checkServerEnv } from "./env";

const valid = {
  APP_ENV: "development",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_exemplo",
};

describe("checkServerEnv", () => {
  it("aceita a configuracao minima com a IA desligada", () => {
    const result = checkServerEnv(valid);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.env.AI_ENABLED).toBe(false);
  });

  it("lista as variaveis ausentes sem expor valores", () => {
    const result = checkServerEnv({ APP_ENV: "development" });
    expect(result).toEqual({
      ok: false,
      missingOrInvalid: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_URL"],
    });
  });

  it("recusa ambiente desconhecido", () => {
    const result = checkServerEnv({ ...valid, APP_ENV: "teste" });
    expect(result.ok).toBe(false);
  });

  it("exige chave e modelo da OpenAI quando a IA esta ligada (RN-IA07)", () => {
    const result = checkServerEnv({ ...valid, AI_ENABLED: "true" });
    expect(result).toEqual({ ok: false, missingOrInvalid: ["OPENAI_API_KEY", "OPENAI_MODEL"] });
  });

  it("aceita a IA ligada com chave e modelo", () => {
    const result = checkServerEnv({
      ...valid,
      AI_ENABLED: "true",
      OPENAI_API_KEY: "sk-exemplo",
      OPENAI_MODEL: "modelo-exemplo",
    });
    expect(result.ok).toBe(true);
  });
});
