/**
 * Fase 07: dashboard contra o Supabase LOCAL com a carga de demonstração.
 * Só roda com POPO_INTEGRACAO_URL e POPO_INTEGRACAO_CHAVE. Valores esperados
 * calculados à parte (ver painel.test.ts no motor).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { Decimal } from "@/modules/pricing-engine";
import { carregarDashboard, lerFiltrosPainel } from "./painel";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

const DATA = "2026-12-14";
const r = (v: string | null, casas = 10) => (v === null ? null : new Decimal(v).toFixed(casas));

async function entrar(email: string): Promise<SupabaseClient> {
  const c = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: "demo-local-123" });
  if (error) throw new Error(`Login de ${email} falhou: ${error.message}`);
  return c;
}

describe.skipIf(!ativo)("Fase 07: dashboard com o Supabase local", () => {
  let gestor: SupabaseClient;
  let vendedor: SupabaseClient;
  beforeAll(async () => {
    [gestor, vendedor] = await Promise.all([entrar("gestor@popo.local"), entrar("vendedor@popo.local")]);
  });

  it("padrão: metas vigentes (crédito à vista, aquisição) e os seis cards", async () => {
    const { painel: p } = await carregarDashboard(gestor, lerFiltrosPainel({ data: DATA }, DATA));
    expect(p.contexto.modalidade).toEqual({ codigo: "CREDITO-VISTA", nome: "Crédito à vista", ehReferencia: true });
    expect(p.contexto.baseCusto).toBe("aquisicao");
    const i = p.indicadores;
    // Outros testes de integração podem criar baterias sem custo e preço (pendentes):
    // elas contam como ativas e pendentes, mas ficam fora das médias.
    const DEMO = ["VOL-45", "VOL-50", "VOL-60", "KRO-60E", "KRO-70", "KRO-75A", "TEN-90", "TEN-100", "TEN-M5", "VOL-M8"];
    const extras = p.produtos.filter((x) => !DEMO.includes(x.codigo));
    expect(extras.every((x) => x.classificacao === "dados_insuficientes")).toBe(true);
    expect([i.produtosAtivos, i.produtosComPendencias, i.abaixoEquilibrio.quantidade, i.abaixoAlvo.quantidade]).toEqual([10 + extras.length, 1 + extras.length, 5, 9]);
    expect(r(i.margemContribuicaoMedia.valor)).toBe("0.1559854487");
    expect(i.margemContribuicaoMedia.considerados).toBe(9);
    expect(r(i.reajusteMedio.valor)).toBe("0.1580238158");
    expect(p.descontos.cenarios.map((c) => r(c.margemContribuicaoMedia))).toEqual(["0.1559854487", "0.1041241383", "0.0794282763"]);
    expect(p.distribuicao.reduce((s, d) => s + d.quantidade, 0)).toBe(i.produtosAtivos);
    expect(p.ranking.codigos[0]).toBe("KRO-60E");
    // Texto decimal sem perda de precisão (não é number).
    expect(typeof i.margemContribuicaoMedia.valor).toBe("string");
    expect(p.versaoMotor).toBe("1.7.0");
    // Uma única menção à bateria usada: a limitação de validação dos efeitos econômicos.
    expect(p.limitacoes.filter((l) => /bateria usada/i.test(l))).toEqual([
      "Os eventuais efeitos econômicos da bateria usada ainda não foram validados e não entram nestes indicadores.",
    ]);
  });

  it("premissas da data de referência e avisos explícitos para a IA", async () => {
    const { painel: p } = await carregarDashboard(gestor, lerFiltrosPainel({ data: DATA }, DATA));
    // 30.000 ÷ 200.000 = 15%; margem desejada 10% (valores da carga fictícia, vigentes desde 01/01/2026).
    expect(p.premissas.dataReferencia).toBe(DATA);
    expect(r(p.premissas.despesasFixas.valor, 2)).toBe("30000.00");
    expect(r(p.premissas.faturamentoPrevisto.valor, 2)).toBe("200000.00");
    expect(r(p.premissas.rateioDespesasFixas.valor, 4)).toBe("0.1500");
    expect(r(p.premissas.margemOperacionalDesejada.valor, 4)).toBe("0.1000");
    expect(p.premissas.rateioDespesasFixas.status).not.toBe("confirmada");
    const a = p.avisosInterpretacao;
    expect(a).toMatchObject({
      dadosFicticios: true,
      resultadosSaoSimulacoes: true,
      mediasAritmeticasSimplesNaoPonderadasPorVendas: true,
      existeFaturamentoRealizado: false,
      existeApuracaoDeLucroLiquido: false,
      reajusteMedioEhRecomendacaoUniforme: false,
      resultadoOperacionalEstimado: true,
      efeitosBateriasUsadasValidados: false,
    });
    expect(a.textos).toHaveLength(8);
  });

  it("data histórica sem parâmetros: premissas pendentes, sem usar os valores atuais", async () => {
    const { painel: p } = await carregarDashboard(gestor, lerFiltrosPainel({ data: "2025-06-01" }, DATA));
    expect(p.premissas.dataReferencia).toBe("2025-06-01");
    expect(p.premissas.despesasFixas.valor).toBeNull();
    expect(p.premissas.faturamentoPrevisto.valor).toBeNull();
    expect(p.premissas.rateioDespesasFixas.valor).toBeNull();
    expect(p.premissas.margemOperacionalDesejada.valor).toBeNull();
    expect(p.premissas.margemOperacionalDesejada.status).toBe("pendente");
  });

  it("filtros: PIX + motocicleta + reposição", async () => {
    const { painel: p } = await carregarDashboard(gestor, lerFiltrosPainel({ data: DATA, condicao: "PIX", categoria: "motocicleta", base: "reposicao", ordem: "maior_margem" }, DATA));
    expect(p.produtos.map((x) => x.codigo).sort()).toEqual(["TEN-M5", "VOL-M8"]);
    expect(p.contexto.modalidade.ehReferencia).toBe(false);
    // TEN-M5: 130 × 0,87 − 90 = 23,10 → 17,769%; VOL-M8: 180 × 0,87 − 126 = 30,60 → 17,000%
    expect(p.produtos.map((x) => r(x.margemContribuicaoPercentual, 6))).toEqual(["0.177692", "0.170000"]);
    expect(r(p.indicadores.margemContribuicaoMedia.valor, 6)).toBe("0.173846");
  });

  it("filtro por fornecedor", async () => {
    const { data } = await gestor.from("fornecedores").select("id").eq("codigo", "FORN-BETA").single();
    const { painel: p } = await carregarDashboard(gestor, lerFiltrosPainel({ data: DATA, fornecedor: data!.id as string }, DATA));
    expect(p.produtos.map((x) => x.codigo).sort()).toEqual(["KRO-60E", "KRO-70", "KRO-75A"]);
  });

  it("Vendedor: o RLS não entrega dados financeiros ao dashboard", async () => {
    const { painel: p } = await carregarDashboard(vendedor, lerFiltrosPainel({ data: DATA }, DATA)).catch(() => ({ painel: null }));
    // Sem leitura de produtos/custos: nenhum indicador financeiro é montado.
    expect(p === null || p.produtos.length === 0).toBe(true);
  });
});
