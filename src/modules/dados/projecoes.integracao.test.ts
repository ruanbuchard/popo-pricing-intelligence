/**
 * F10-R03: a projeção de demonstração MIX-2027-01 fecha ao centavo.
 * Só roda contra o Supabase LOCAL com a carga de demonstração.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { projetarResultado } from "@/modules/pricing-engine";
import { carregarProjecao } from "./projecoes";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

const MIX = "d0000000-0000-0000-0010-00000000d002";

describe.skipIf(!ativo)("F10-R03: projeção por composição da demonstração", () => {
  let gestor: SupabaseClient;
  beforeAll(async () => {
    gestor = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await gestor.auth.signInWithPassword({ email: "gestor@popo.local", password: "demo-local-123" });
    if (error) throw new Error(error.message);
  });

  it("margem de contribuição − despesas fixas = resultado operacional exibido", async () => {
    const p = await carregarProjecao(gestor, MIX);
    const r = projetarResultado(p.entrada);
    const l = (k: string) => r.linhas.find((x) => x.chave === k)!.valor!;
    expect(l("resultadoOperacional").toFixed(2)).toBe("-435.05");
    for (const x of r.linhas) expect(x.valor!.decimalPlaces()).toBeLessThanOrEqual(2);
    expect(l("margemContribuicao").minus(l("despesasFixas")).eq(l("resultadoOperacional"))).toBe(true);
  });
});
