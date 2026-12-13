import { describe, expect, it, vi } from "vitest";
import { checkServerEnv } from "./env";
import { verificarBanco, verificarProntidao, verificarSupabase } from "./prontidao";

const env = checkServerEnv({
  APP_ENV: "staging",
  NEXT_PUBLIC_SUPABASE_URL: "https://owxnhadommvtprgbgydm.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_exemplo",
});

// Corpo "true": e o que a funcao de prontidao do banco devolve (REV-05).
const respostaOk = () => Promise.resolve(new Response("true", { status: 200 }));

describe("verificarSupabase (AUD-03)", () => {
  it("consulta /auth/v1/health com a chave publicavel e tempo limite", async () => {
    const fetchFalso = vi.fn(respostaOk);
    expect(await verificarSupabase("https://x.supabase.co", "chave", fetchFalso as never)).toBe("ok");
    const [url, opcoes] = fetchFalso.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://x.supabase.co/auth/v1/health");
    expect((opcoes.headers as Record<string, string>).apikey).toBe("chave");
    expect(opcoes.signal).toBeInstanceOf(AbortSignal);
  });

  it("resposta de erro vira indisponivel", async () => {
    const fetchFalso = () => Promise.resolve(new Response("detalhe interno", { status: 500 }));
    expect(await verificarSupabase("https://x.supabase.co", "chave", fetchFalso as never)).toBe("indisponivel");
  });

  it("falha de rede vira indisponivel, sem repassar a mensagem", async () => {
    const fetchFalso = () => Promise.reject(new Error("getaddrinfo ENOTFOUND segredo"));
    expect(await verificarSupabase("https://x.supabase.co", "chave", fetchFalso as never)).toBe("indisponivel");
  });

  it("demora alem do limite vira tempo_esgotado", async () => {
    const fetchLento = (_: unknown, opcoes: RequestInit) =>
      new Promise<Response>((_, rejeitar) => {
        opcoes.signal?.addEventListener("abort", () => rejeitar(opcoes.signal?.reason));
      });
    expect(await verificarSupabase("https://x.supabase.co", "chave", fetchLento as never, 20)).toBe(
      "tempo_esgotado",
    );
  });
});

describe("verificarProntidao (AUD-03)", () => {
  it("pronto quando configuracao e Supabase estao ok; IA desligada nao bloqueia", async () => {
    const r = await verificarProntidao(env, respostaOk as never);
    expect(r.status).toBe("pronto");
    expect(r.ia).toBe("desativada");
    expect(r.supabaseProjeto).toBe("owxnhadommvtprgbgydm");
  });

  it("nao pronto quando o Supabase cai, sem expor detalhes", async () => {
    const fetchFalso = () => Promise.reject(new Error("senha=123"));
    const r = await verificarProntidao(env, fetchFalso as never);
    expect(r.status).toBe("nao_pronto");
    expect(r.dependencias.supabase).toBe("indisponivel");
    expect(JSON.stringify(r)).not.toContain("senha");
    expect(JSON.stringify(r)).not.toContain("sb_publishable_exemplo");
  });

  it("configuracao invalida lista so os nomes e nem tenta o Supabase", async () => {
    const fetchFalso = vi.fn(respostaOk);
    const r = await verificarProntidao(checkServerEnv({ APP_ENV: "staging" }), fetchFalso as never);
    expect(r.status).toBe("nao_pronto");
    expect(r.configuracaoPendente).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});

describe("verificarBanco (REV-05)", () => {
  it("chama a funcao de prontidao pela API REST com a chave publicavel", async () => {
    const fetchFalso = vi.fn(respostaOk);
    expect(await verificarBanco("https://x.supabase.co", "chave", fetchFalso as never)).toBe("ok");
    const [url, opcoes] = fetchFalso.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://x.supabase.co/rest/v1/rpc/verificar_prontidao_banco");
    expect(opcoes.method).toBe("POST");
    expect((opcoes.headers as Record<string, string>).apikey).toBe("chave");
  });
  it("resposta diferente de true nao conta como pronto", async () => {
    const fetchFalso = () => Promise.resolve(new Response("[]", { status: 200 }));
    expect(await verificarBanco("https://x.supabase.co", "chave", fetchFalso as never)).toBe("indisponivel");
  });
  it("funcao ausente (migration nao aplicada) deixa a aplicacao nao pronta", async () => {
    const fetchFalso = (url: URL) =>
      Promise.resolve(new Response(String(url).includes("/rpc/") ? "{\"code\":\"PGRST202\"}" : "true", { status: String(url).includes("/rpc/") ? 404 : 200 }));
    const r = await verificarProntidao(env, fetchFalso as never);
    expect(r.status).toBe("nao_pronto");
    expect(r.dependencias).toEqual({ configuracao: "ok", supabase: "ok", banco: "indisponivel" });
    expect(JSON.stringify(r)).not.toContain("PGRST202");
  });
  it("a resposta de prontidao nao traz nenhum dado financeiro", async () => {
    const r = await verificarProntidao(env, respostaOk as never);
    expect(r.dependencias.banco).toBe("ok");
    expect(Object.keys(r).sort()).toEqual(["ambiente", "dependencias", "ia", "status", "supabaseProjeto", "verificadoEm", "versao"]);
  });
});
