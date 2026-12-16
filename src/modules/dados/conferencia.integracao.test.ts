/**
 * Fase 12.3: conferência INDEPENDENTE da metodologia financeira.
 *
 * Os valores esperados abaixo foram calculados por scripts/conferencia_financeira.py
 * (Python, biblioteca decimal, sem usar o código TypeScript do sistema) a partir
 * dos parâmetros fictícios da carga de demonstração. Este teste carrega os dados
 * do Supabase LOCAL e compara com o que o sistema calcula.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Decimal from "decimal.js";
import { beforeAll, describe, expect, it } from "vitest";
import { analisarInvestimentos, analisarRentabilidade } from "@/modules/analise/rentabilidade";
import { projetarResultado } from "@/modules/pricing-engine";
import { carregarProjecao, listarProjecoes } from "./projecoes";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

// [mês, quantidade, faturamento, CMV, margem de contribuição, resultado operacional, ponto de equilíbrio, margem de segurança %]
const PLANO: Array<[string, number, string, string, string, string, string | null, string | null]> = [
  ["2027-01", 455, "213650.00", "150650.00", "29564.95", "-435.05", "216793.87", "-1.47"],
  ["2027-02", 388, "181850.00", "128220.00", "25170.39", "-4829.61", "216742.77", "-19.19"],
  ["2027-03", 410, "192660.00", "135845.00", "26665.22", "-3334.78", "216754.26", "-12.51"],
  ["2027-04", 410, "192660.00", "135845.00", "26665.22", "-3334.78", "216754.26", "-12.51"],
  ["2027-05", 455, "213650.00", "150650.00", "29564.95", "-435.05", "216793.87", "-1.47"],
  ["2027-06", 525, "246320.00", "173675.00", "34096.64", "4096.64", "216725.17", "12.01"],
  ["2027-07", 546, "256380.00", "184908.00", "31349.95", "1349.95", "245340.10", "4.31"],
  ["2027-08", 501, "235390.00", "169759.00", "28794.21", "-1205.79", "245247.22", "-4.19"],
  ["2027-09", 434, "203590.00", "146815.40", "24913.25", "-5086.75", "245158.70", "-20.42"],
  ["2027-10", 434, "203590.00", "146815.40", "24913.25", "-5086.75", "245158.70", "-20.42"],
  ["2027-11", 455, "213650.00", "154090.00", "26124.95", "-3875.05", "245340.18", "-14.83"],
  ["2027-12", 501, "235390.00", "169759.00", "28794.21", "-1205.79", "245247.22", "-4.19"],
];
const CAPITAL: Record<string, string> = {"2027-01": "320000.00", "2027-02": "309000.00", "2027-03": "309000.00", "2027-04": "320000.00", "2027-05": "336500.00", "2027-06": "342000.00", "2027-07": "331000.00", "2027-08": "314500.00", "2027-09": "314500.00", "2027-10": "320000.00", "2027-11": "331000.00", "2027-12": "320000.00"};
const INVEST: Record<string, { roi: string; payback: number; vpl: string; tir: string }> = {"INV-CAMPANHA": {"roi": "20.00", "payback": 2, "vpl": "413.22", "tir": "13.07"}, "INV-TESTADOR": {"roi": "20.00", "payback": 10, "vpl": "3874.55", "tir": "2.92"}, "INV-SISTEMA": {"roi": "0.00", "payback": 24, "vpl": "-3969.59", "tir": "0.00"}};

const c2 = (v: Decimal | null | undefined | string) => (v === null || v === undefined ? null : new Decimal(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2));
const pct = (v: Decimal | null | undefined | string) => (v === null || v === undefined ? null : new Decimal(v).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2));

describe.skipIf(!ativo)("Fase 12.3: conferência independente com a base demonstrativa", () => {
  let gestor: SupabaseClient;
  let ids: Map<string, string>;
  beforeAll(async () => {
    gestor = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await gestor.auth.signInWithPassword({ email: "gestor@popo.local", password: "demo-local-123" });
    if (error) throw new Error(error.message);
    ids = new Map((await listarProjecoes(gestor)).map((p) => [p.codigo, p.id]));
  });

  it.each(PLANO)("Plano anual %s: DRE, ponto de equilíbrio e margem de segurança batem com o cálculo independente", async (mes, qtd, fat, cmv, mc, ro, pe, ms) => {
    const p = await carregarProjecao(gestor, ids.get(`PLANO-${mes}`)!);
    const r = projetarResultado(p.entrada);
    const linha = (k: string) => r.linhas.find((x) => x.chave === k)!.valor;
    expect(p.itens.reduce((s, i) => s + Number(i.quantidade), 0)).toBe(qtd);
    expect(c2(r.indicadores.faturamento.valor)).toBe(fat);
    expect(c2(linha("cmv"))).toBe(cmv);
    expect(c2(r.indicadores.margemContribuicao.valor)).toBe(mc);
    expect(c2(r.indicadores.resultadoOperacional.valor)).toBe(ro);
    expect(c2(r.indicadores.pontoEquilibrio.valor)).toBe(pe);
    expect(pct(r.indicadores.margemSegurancaPercentual.valor)).toBe(ms);
    // Sem dupla contagem: cada linha entra uma vez e a DRE fecha ao centavo.
    expect(linha("margemContribuicao")!.minus(linha("despesasFixas")!).eq(linha("resultadoOperacional")!)).toBe(true);
    expect(r.erros).toEqual([]);
  });

  it("Plano anual: total do ano conferido (faturamento e resultado operacional)", async () => {
    let fat = new Decimal(0);
    let ro = new Decimal(0);
    for (const [mes] of PLANO) {
      const r = projetarResultado((await carregarProjecao(gestor, ids.get(`PLANO-${mes}`)!)).entrada);
      fat = fat.plus(r.indicadores.faturamento.valor!);
      ro = ro.plus(r.indicadores.resultadoOperacional.valor!);
    }
    expect(fat.toFixed(2)).toBe("2588780.00");
    expect(ro.toFixed(2)).toBe("-23382.81");
  });

  it("Cenário de referência (consolidado): MC 50.000, RO 20.000, PE 120.000, GAO 2,5 e rentabilidade 6,25% com giro 0,625", async () => {
    const r = projetarResultado((await carregarProjecao(gestor, ids.get("REF-2027-01")!)).entrada);
    expect(c2(r.indicadores.margemContribuicao.valor)).toBe("50000.00");
    expect(c2(r.indicadores.resultadoOperacional.valor)).toBe("20000.00");
    expect(c2(r.indicadores.pontoEquilibrio.valor)).toBe("120000.00");
    expect(c2(r.alavancagem.valor)).toBe("2.50");
    const { analise } = await analisarRentabilidade(gestor, ids.get("REF-2027-01"));
    expect(pct(analise!.retornoOperacional)).toBe("6.25");
    expect(new Decimal(analise!.giroCapital!).toFixed(3)).toBe("0.625");
  });

  it.each(Object.entries(CAPITAL))("Plano anual %s: rentabilidade usa o capital do mesmo mês (%s)", async (mes, capital) => {
    const { analise } = await analisarRentabilidade(gestor, ids.get(`PLANO-${mes}`));
    expect(c2(analise!.capitalBase.valor)).toBe(capital);
    const linha = PLANO.find((x) => x[0] === mes)!;
    expect(pct(new Decimal(linha[5]).div(capital))).toBe(pct(analise!.retornoOperacional));
  });

  it.each(Object.entries(INVEST))("%s: ROI, payback, VPL e TIR batem com o cálculo independente", async (codigo, e) => {
    const todos = await analisarInvestimentos(gestor, { projeto: undefined, comparar: [], ajustes: {}, digitado: {}, erros: [] });
    const id = todos.projetos.find((p) => p.codigo === codigo)!.id;
    const a = await analisarInvestimentos(gestor, { projeto: id, comparar: [], ajustes: {}, digitado: {}, erros: [] });
    const i = a.selecionado!.indicadores;
    expect(pct(i.roi)).toBe(e.roi);
    expect(i.paybackPeriodo).toBe(e.payback);
    expect(c2(i.vpl)).toBe(e.vpl);
    expect(pct(i.tir)).toBe(e.tir);
  });
});
