import { describe, expect, it } from "vitest";
import { checkServerEnv, projetoSupabase } from "./env";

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
    expect(checkServerEnv({ ...valid, APP_ENV: "teste" }).ok).toBe(false);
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

  it("AUD-07: opcionais vazios nao impedem o funcionamento com a IA desligada", () => {
    const result = checkServerEnv({
      ...valid,
      AI_ENABLED: "",
      OPENAI_API_KEY: "",
      OPENAI_MODEL: "  ",
      SUPABASE_SECRET_KEY: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.env.AI_ENABLED).toBe(false);
      expect(result.env.OPENAI_API_KEY).toBeUndefined();
      expect(result.avisos).toEqual([]);
    }
  });

  it("AUD-07: IA ligada com chave vazia continua sendo recusada", () => {
    const result = checkServerEnv({ ...valid, AI_ENABLED: "true", OPENAI_API_KEY: "", OPENAI_MODEL: "m" });
    expect(result).toEqual({ ok: false, missingOrInvalid: ["OPENAI_API_KEY"] });
  });

  it("recusa AI_ENABLED com valor diferente de true ou false", () => {
    expect(checkServerEnv({ ...valid, AI_ENABLED: "sim" }).ok).toBe(false);
  });

  it("AUD-08: avisa quando a chave secreta do Supabase esta no ambiente, sem mostrar o valor", () => {
    const result = checkServerEnv({ ...valid, SUPABASE_SECRET_KEY: "sb_secret_exemplo" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.avisos).toHaveLength(1);
      expect(JSON.stringify(result)).not.toContain("sb_secret_exemplo");
    }
  });

  it("recusa URL do Supabase que nao e http ou https", () => {
    expect(checkServerEnv({ ...valid, NEXT_PUBLIC_SUPABASE_URL: "ftp://exemplo" }).ok).toBe(false);
  });
});

describe("projetoSupabase", () => {
  it("extrai o projeto da URL publica", () => {
    expect(projetoSupabase("https://owxnhadommvtprgbgydm.supabase.co")).toBe("owxnhadommvtprgbgydm");
    expect(projetoSupabase("http://127.0.0.1:54321")).toBe("local");
    expect(projetoSupabase("https://exemplo.com")).toBeNull();
  });
});
