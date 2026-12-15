/**
 * Fase 08: contextos do analista montados contra o Supabase LOCAL com a carga
 * de demonstração (só roda com POPO_INTEGRACAO_URL e POPO_INTEGRACAO_CHAVE).
 * Confere que os valores oficiais do motor chegam intactos ao contexto e que
 * nada além do necessário é enviado ao modelo. Sem chamadas à OpenAI.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { carregarContextoIA } from "./carregador";
import type { ContextoIA } from "./contexto";
import { montarPedido } from "./prompt";
import type { PedidoAnalise } from "./servico";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const DATA = "2026-12-14";

async function entrar(email: string): Promise<SupabaseClient> {
  const c = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: "demo-local-123" });
  if (error) throw new Error(`Login de ${email} falhou: ${error.message}`);
  return c;
}

const valor = (c: ContextoIA, id: string) => c.evidencias.find((e) => e.id === id)?.exibicao;

describe.skipIf(!ativo)("Fase 08: contexto do analista com o Supabase local", () => {
  let gestor: SupabaseClient;
  beforeAll(async () => {
    gestor = await entrar("gestor@popo.local");
  });

  it("catálogo: indicadores oficiais do dashboard (cenário geral das avaliações)", async () => {
    const c = await carregarContextoIA(gestor, { tipo: "catalogo", parametros: { data: DATA } }, DATA);
    expect(c.tipo).toBe("catalogo");
    // Outros testes de integração podem criar baterias pendentes em paralelo:
    // elas contam como ativas e pendentes, mas ficam fora das médias.
    expect(Number(valor(c, "catalogo.produtosAtivos"))).toBeGreaterThanOrEqual(10);
    expect(Number(valor(c, "catalogo.produtosComPendencias"))).toBeGreaterThanOrEqual(1);
    expect(valor(c, "catalogo.abaixoEquilibrio")).toBe("5");
    expect(valor(c, "catalogo.abaixoEquilibrio.avaliados")).toBe("9");
    expect(valor(c, "catalogo.abaixoAlvo")).toBe("9");
    expect(valor(c, "catalogo.margemContribuicaoMedia")).toBe("15,60%");
    expect(valor(c, "catalogo.reajusteMedio")).toBe("15,80%");
    expect(c.produtos.map((p) => p.codigo)).toContain("TEN-100");
    expect(c.pendencias.join(" ")).toContain("TEN-100");
    expect(c.avisos.join(" ")).toContain("fictícios");
  });

  it("produto VOL-60: custo, preço, alvo, contribuição e reajuste", async () => {
    const c = await carregarContextoIA(gestor, { tipo: "produto", parametros: { produto: VOL60, data: DATA } }, DATA);
    expect(valor(c, "produto.VOL-60.custoAquisicao")).toBe("R$ 350,00");
    expect(valor(c, "produto.VOL-60.precoTabela")).toBe("R$ 500,00");
    expect(valor(c, "produto.VOL-60.precoAlvo")).toBe("R$ 588,24");
    expect(valor(c, "produto.VOL-60.margemContribuicao")).toBe("R$ 72,50");
    expect(valor(c, "produto.VOL-60.reajusteNecessario")).toBe("17,65%");
  });

  it("simulação com 10% de desconto: preço, contribuição, redução, volume e resultado", async () => {
    const c = await carregarContextoIA(gestor, { tipo: "simulacao", parametros: { produto: VOL60, data: DATA, desconto: "10" } }, DATA);
    expect(valor(c, "simulacao.principal.precoCobrado")).toBe("R$ 450,00");
    expect(valor(c, "simulacao.principal.margemContribuicao")).toBe("R$ 30,25");
    expect(valor(c, "simulacao.principal.reducaoContribuicaoPercentual")).toBe("58,28%");
    expect(valor(c, "simulacao.principal.volumeAdicional")).toBe("139,67%");
    expect(valor(c, "simulacao.principal.resultadoOperacional")).toBe("R$ -37,25");
  });

  it("o pedido ao modelo não leva UUIDs, e-mails nem chaves", async () => {
    const pedidos: PedidoAnalise[] = [
      { tipo: "catalogo" as const, parametros: { data: DATA } },
      { tipo: "simulacao" as const, parametros: { produto: VOL60, data: DATA, desconto: "10" } },
    ];
    for (const pedido of pedidos) {
      const c = await carregarContextoIA(gestor, pedido, DATA);
      const { entrada } = montarPedido(c, "Analise");
      expect(entrada).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      expect(entrada).not.toMatch(/@popo\.local|sb_publishable|sb_secret|sk-/);
      expect(entrada.length).toBeLessThan(60_000);
    }
  });

  it("produto sem identificador não monta contexto", async () => {
    await expect(carregarContextoIA(gestor, { tipo: "produto", parametros: { data: DATA } }, DATA)).rejects.toThrow();
  });
});
