/**
 * Fase 06: análise de preço e visão comercial contra o Supabase LOCAL com a
 * carga de demonstração. Só roda com POPO_INTEGRACAO_URL e POPO_INTEGRACAO_CHAVE.
 * Valores esperados calculados à mão com os dados fictícios da VOL-60 (ver fase06.test.ts).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { Decimal } from "@/modules/pricing-engine";
import { analisarProduto } from "./precificacao";
import { carregarVisaoComercial, simularComercial } from "./comercial";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const DATA = "2026-12-14";
const r2 = (v: string | null) => (v === null ? null : new Decimal(v).toFixed(2));

async function entrar(email: string): Promise<SupabaseClient> {
  const c = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: "demo-local-123" });
  if (error) throw new Error(`Login de ${email} falhou: ${error.message}`);
  return c;
}

describe.skipIf(!ativo)("Fase 06: integração da análise com o Supabase local", () => {
  let gestor: SupabaseClient;
  let vendedor: SupabaseClient;
  beforeAll(async () => {
    [gestor, vendedor] = await Promise.all([entrar("gestor@popo.local"), entrar("vendedor@popo.local")]);
  });

  it("cenários 1, 2, 4 e 5: VOL-60 com dados persistidos, base de aquisição da política", async () => {
    const a = await analisarProduto(gestor, { produtoId: VOL60, data: DATA });
    expect(a.contexto.baseCusto).toBe("aquisicao");
    expect(a.contexto.condicao).toBe("CREDITO-VISTA");
    expect(r2(a.preco.precoTabela)).toBe("500.00");
    expect(r2(a.preco.tabela.margemContribuicao)).toBe("72.50");
    expect(r2(a.preco.precoAlvoComercial)).toBe("588.24");
    expect(r2(a.preco.diferencaAbsoluta)).toBe("-88.24");
    expect(a.preco.classificacao).toBe("contribuicao_insuficiente");
    expect(a.preco.indicadores.comparacaoMeta.usoEmpresarial).toBe("somente_simulacao");
    expect(a.memoria.length).toBeGreaterThan(8);
  });

  it("cenário 3: base de reposição", async () => {
    const a = await analisarProduto(gestor, { produtoId: VOL60, data: DATA, base: "reposicao" });
    expect(r2(a.preco.tabela.margemContribuicao)).toBe("57.50");
    expect(r2(a.preco.precoAlvoComercial)).toBe("613.45");
  });

  it("cenários 6 a 10: descontos, pagamentos, reajuste e sinal da contribuição", async () => {
    const a = await analisarProduto(gestor, { produtoId: VOL60, data: DATA, desconto: "0.10" });
    expect(a.simulacao.cenarios.map((c) => r2(c.precoCobrado))).toEqual(["500.00", "465.00", "450.00"]);
    expect(r2(a.simulacao.principal.margemContribuicao)).toBe("30.25");
    expect(a.simulacao.principal.sinalContribuicao).toBe("positiva");
    expect(a.preco.reajusteNecessario).toBe("0.17648");
    const pix = a.simulacao.condicoes.find((c) => c.codigo === "PIX")!;
    // 450 × 0,87 − 350 = 41,50; referência (crédito à vista) 30,25 → +11,25
    expect(r2(pix.margemContribuicao)).toBe("41.50");
    expect(r2(pix.diferencaReferencia)).toBe("11.25");
    // Realinhamento: bateria usada e autorização de venda fora do fluxo principal.
    expect(JSON.stringify(a)).not.toMatch(/bateriaUsada|foraDaPolitica|precoMinimoVendedor|beneficio/);
  });

  it("precificação por modalidade a partir do banco: mesmo custo, só a taxa muda", async () => {
    const a = await analisarProduto(gestor, { produtoId: VOL60, data: DATA, base: "aquisicao" });
    const por = Object.fromEntries(a.modalidades.map((m) => [m.codigo, m]));
    expect(new Set(a.modalidades.map((m) => m.custo))).toEqual(new Set(["350"]));
    expect([por.PIX!.limiteCoberturaVariavel, por.PIX!.equilibrioOperacional, por.PIX!.precoAlvo]).toEqual(["402.3", "486.12", "564.52"]);
    expect([por["CREDITO-10X"]!.limiteCoberturaVariavel, por["CREDITO-10X"]!.equilibrioOperacional, por["CREDITO-10X"]!.precoAlvo]).toEqual(["448.72", "555.56", "660.38"]);
    expect(por["CREDITO-VISTA"]!.ehReferencia).toBe(true);
    expect(r2(por.PIX!.diferencaReferencia)).toBe("-23.72");
  });

  it("desconto pelo preço negociado não diverge do preço informado", async () => {
    const a = await analisarProduto(gestor, { produtoId: VOL60, data: DATA, precoNegociado: "477.77" });
    expect(a.simulacao.descontoOrigem).toBe("preco_negociado");
    expect(r2(a.simulacao.principal.precoCobrado)).toBe("477.77");
  });

  it("cenário 17: TEN-100 com dados pendentes não vira zero", async () => {
    const { data } = await gestor.from("produtos").select("id").eq("codigo", "TEN-100").single();
    const a = await analisarProduto(gestor, { produtoId: data!.id as string, data: DATA });
    expect(a.preco.classificacao).toBe("dados_insuficientes");
    expect(a.preco.tabela.margemContribuicao).toBeNull();
    expect(a.preco.percentualVariavel).toBe("0.155");
    expect(a.faltantes.join(" ")).toMatch(/Preço de tabela/);
    expect(a.faltantes.join(" ")).toMatch(/Custo/);
  });

  it("Vendedor: análise financeira é negada pelo RLS", async () => {
    await expect(analisarProduto(vendedor, { produtoId: VOL60, data: DATA })).rejects.toThrow(/não encontrado|permissão/);
  });

  it("Vendedor: visão comercial sem nenhum dado financeiro proibido", async () => {
    const v = await carregarVisaoComercial(vendedor, DATA);
    const vol = v.produtos.find((p) => p.codigo === "VOL-60")!;
    expect(r2(vol.precoTabela)).toBe("500.00");
    expect(v.limiteVendedor).toBe("0.050000");
    // Identificadores (UUID aleatório) ficam fora: "350" ou "365" dentro de um id não é dado financeiro.
    const json = JSON.stringify(v, (k, val: unknown) => (k === "id" ? undefined : val));
    expect(json).not.toMatch(/custo|beneficio|margem|taxa|350|365/i);
    const dentro = simularComercial(v, vol, "0.05", true);
    expect(dentro.situacao).toBe("dentro_politica");
    const fora = simularComercial(v, vol, "0.10", false);
    expect(fora.situacao).toBe("autorizacao_gestor");
    expect(r2(fora.totalCobrado)).toBe("520.00");
    expect(JSON.stringify(fora)).not.toMatch(/custo|margem|beneficio/i);
  });
});
