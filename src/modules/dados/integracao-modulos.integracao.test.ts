/**
 * Fase 12.3 (item 5): integração entre os módulos financeiros.
 *
 * Cada passo altera UM parâmetro no Supabase LOCAL e confere o efeito nos
 * indicadores dependentes, com a variação esperada calculada à parte no teste.
 * Tudo acontece num ano distante (2050 a 2089, sorteado), com códigos próprios,
 * para não tocar nos cenários de demonstração nem nos outros testes.
 *
 * Também confere o que é dinâmico e o que é histórico:
 * - projeção sem preço/custo informado acompanha os parâmetros vigentes;
 * - projeção com preço e custo informados mantém esses dois valores congelados;
 * - projeções de demonstração de outros meses não mudam.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Decimal from "decimal.js";
import { beforeAll, describe, expect, it } from "vitest";
import { analisarInvestimentos, analisarRentabilidade } from "@/modules/analise/rentabilidade";
import { calcularPrecos, projetarResultado } from "@/modules/pricing-engine";
import { carregarParametrosProduto } from "./parametros";
import { carregarProjecao, listarProjecoes } from "./projecoes";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) throw new Error("Testes de integração só rodam contra o Supabase local.");

const VOL45 = "d0000000-0000-0000-0000-00000000a001";
const ANO = 2050 + Math.floor(Math.random() * 40);
const DATA = `${ANO}-03-01`;
const INICIO_ANO = `${ANO}-01-01`;
const COND = `TST-${ANO}`;
const HOJE = new Date().toISOString().slice(0, 10);
const QUALIDADE = { status_dado: "ficticia", origem: "Teste de integração (dado fictício)", data_referencia: HOJE, responsavel: "Teste automatizado" };

const D = (v: Decimal.Value) => new Decimal(v);
const r2 = (v: Decimal) => v.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

type Resultado = ReturnType<typeof projetarResultado>;
const linha = (r: Resultado, k: string) => r.linhas.find((x) => x.chave === k)!.valor!;

describe.skipIf(!ativo)(`Integração entre os módulos (ano de teste ${ANO})`, () => {
  let g: SupabaseClient;
  let dinamica = "";
  let congelada = "";
  let base: Resultado;
  let baseCongelada: Resultado;
  let referenciaHistorica = "";

  const cabecalho = (codigo: string, id?: string) => ({
    ...(id ? { id } : {}),
    codigo,
    nome: `Integração ${codigo}`,
    competencia: DATA,
    modo: "composicao",
    ...QUALIDADE,
  });
  const resultado = async (id: string) => projetarResultado((await carregarProjecao(g, id)).entrada);
  const salvar = async (cab: object, itens: object[]) => {
    const { data, error } = await g.rpc("salvar_projecao", { p_cabecalho: cab, p_itens: itens, p_modalidades: [{ condicao_codigo: COND, participacao: "1" }] });
    if (error) throw new Error(error.message);
    return String(data);
  };
  const inserir = async (tabela: string, linha: object) => {
    const { error } = await g.from(tabela).insert(linha);
    if (error) throw new Error(`${tabela}: ${error.message}`);
  };

  beforeAll(async () => {
    g = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await g.auth.signInWithPassword({ email: "gestor@popo.local", password: "demo-local-123" });
    if (error) throw new Error(error.message);

    await inserir("condicoes_pagamento", { codigo: COND, nome: `Teste ${ANO}`, modalidade: "pix", parcelas: 1, taxa_efetiva: "0.01", prazo_recebimento_dias: 0, vigencia_inicio: INICIO_ANO, ...QUALIDADE });
    dinamica = await salvar(cabecalho(`INT-${ANO}-D`), [{ produto_id: VOL45, quantidade: "100", desconto: "0" }]);
    congelada = await salvar(cabecalho(`INT-${ANO}-C`), [{ produto_id: VOL45, quantidade: "100", desconto: "0", preco_venda: "450", custo_unitario: "280" }]);
    base = await resultado(dinamica);
    baseCongelada = await resultado(congelada);
    referenciaHistorica = (await listarProjecoes(g)).find((p) => p.codigo === "PLANO-2027-01")!.id;
  });

  it("ponto de partida: as duas projeções calculam sem erros", () => {
    expect(base.erros).toEqual([]);
    expect(baseCongelada.erros).toEqual([]);
    expect(r2(linha(baseCongelada, "faturamento")).toFixed(2)).toBe("45000.00");
    expect(r2(linha(baseCongelada, "cmv")).toFixed(2)).toBe("28000.00");
  });

  it("custo de aquisição alterado: CMV da projeção dinâmica muda em quantidade × diferença; a congelada não muda", async () => {
    const antes = D((await carregarParametrosProduto(g, VOL45, DATA)).custoAquisicao.valor!);
    await inserir("custos_aquisicao", { produto_id: VOL45, vigencia_inicio: INICIO_ANO, custo_unitario: "300", ...QUALIDADE });
    const r = await resultado(dinamica);
    expect(linha(r, "cmv").minus(linha(base, "cmv")).toFixed(2)).toBe(D(300).minus(antes).times(100).toFixed(2));
    expect(linha(r, "resultadoOperacional").minus(linha(base, "resultadoOperacional")).toFixed(2)).toBe(D(300).minus(antes).times(-100).toFixed(2));
    expect(linha(r, "faturamento").eq(linha(base, "faturamento"))).toBe(true);
    const c = await resultado(congelada);
    expect(linha(c, "cmv").eq(linha(baseCongelada, "cmv"))).toBe(true);
    base = r;
  });

  it("custo de reposição aumenta: o preço-alvo na base reposição sobe; a DRE (base aquisição) não muda", async () => {
    await inserir("custos_reposicao", { produto_id: VOL45, vigencia_inicio: INICIO_ANO, custo_unitario: "400", ...QUALIDADE });
    const p = await carregarParametrosProduto(g, VOL45, DATA);
    expect(D(p.custoReposicao.valor!).toFixed(2)).toBe("400.00");
    const e = p.entradasPreco;
    const pAq = calcularPrecos({ ...e, custo: p.custoAquisicao });
    const pRep = calcularPrecos({ ...e, custo: p.custoReposicao });
    const divisor = D(1).minus(D(e.tributos.valor!)).minus(D(e.despesasVariaveis.valor!)).minus(D(e.condicaoPagamento.valor!)).minus(D(e.despesasFixasRateadas!.valor!)).minus(D(e.margemDesejada!.valor!));
    expect(pRep.precoAlvo!.toFixed(6)).toBe(D(400).div(divisor).toFixed(6));
    expect(pRep.precoAlvo!.gt(pAq.precoAlvo!)).toBe(true);
    const r = await resultado(dinamica);
    expect(linha(r, "cmv").eq(linha(base, "cmv"))).toBe(true); // sem dupla contagem: a DRE usa só o custo de aquisição
  });

  it("despesa variável percentual nova: despesas variáveis sobem cerca de 1% do faturamento, preço-alvo sobe", async () => {
    const alvoAntes = calcularPrecos((await carregarParametrosProduto(g, VOL45, DATA)).entradasPreco).precoAlvo!;
    await inserir("despesas_variaveis", { nome: `Teste ${ANO}`, taxa: "0.01", vigencia_inicio: INICIO_ANO, ...QUALIDADE });
    const r = await resultado(dinamica);
    const delta = linha(r, "despesasVariaveis").minus(linha(base, "despesasVariaveis"));
    expect(delta.minus(linha(base, "faturamento").times("0.01")).abs().lte("0.01")).toBe(true);
    expect(linha(r, "resultadoOperacional").minus(linha(base, "resultadoOperacional")).neg().eq(delta)).toBe(true);
    expect(linha(r, "taxasFinanceiras").eq(linha(base, "taxasFinanceiras"))).toBe(true);
    expect(calcularPrecos((await carregarParametrosProduto(g, VOL45, DATA)).entradasPreco).precoAlvo!.gt(alvoAntes)).toBe(true);
    base = r;
  });

  it("despesa fixa aumenta R$ 1.000: resultado cai R$ 1.000, ponto de equilíbrio = despesas fixas ÷ MC%", async () => {
    const alvoAntes = calcularPrecos((await carregarParametrosProduto(g, VOL45, DATA)).entradasPreco).precoAlvo!;
    await inserir("despesas_fixas", { categoria: `Teste ${ANO}`, valor_mensal: "1000", eh_financeira: false, vigencia_inicio: INICIO_ANO, ...QUALIDADE });
    const r = await resultado(dinamica);
    expect(linha(r, "despesasFixas").minus(linha(base, "despesasFixas")).toFixed(2)).toBe("1000.00");
    expect(linha(r, "resultadoOperacional").minus(linha(base, "resultadoOperacional")).toFixed(2)).toBe("-1000.00");
    expect(linha(r, "margemContribuicao").eq(linha(base, "margemContribuicao"))).toBe(true);
    const mcPct = linha(r, "margemContribuicao").div(linha(r, "faturamento"));
    expect(r2(r.indicadores.pontoEquilibrio.valor!).toFixed(2)).toBe(r2(linha(r, "despesasFixas").div(mcPct)).toFixed(2));
    // O rateio (F) do preço-alvo também sobe.
    expect(calcularPrecos((await carregarParametrosProduto(g, VOL45, DATA)).entradasPreco).precoAlvo!.gt(alvoAntes)).toBe(true);
    base = r;
  });

  it("taxa financeira muda de 1% para 3% (nova vigência): taxas sobem 2% do faturamento", async () => {
    const { error } = await g.from("condicoes_pagamento").update({ vigencia_fim: `${ANO}-02-28` }).eq("codigo", COND).eq("vigencia_inicio", INICIO_ANO);
    if (error) throw new Error(error.message);
    await inserir("condicoes_pagamento", { codigo: COND, nome: `Teste ${ANO}`, modalidade: "pix", parcelas: 1, taxa_efetiva: "0.03", prazo_recebimento_dias: 0, vigencia_inicio: DATA, ...QUALIDADE });
    const r = await resultado(dinamica);
    expect(r2(linha(r, "taxasFinanceiras")).toFixed(2)).toBe(r2(linha(r, "faturamento").times("0.03")).toFixed(2));
    expect(linha(r, "taxasFinanceiras").minus(linha(base, "taxasFinanceiras")).toFixed(2)).toBe(r2(linha(base, "faturamento").times("0.02")).toFixed(2));
    expect(linha(r, "despesasVariaveis").eq(linha(base, "despesasVariaveis"))).toBe(true);
    base = r;
  });

  it("meta de rentabilidade 10% → 15%: preço-alvo = C ÷ (1 − T − V − G − F − L)", async () => {
    const e = (await carregarParametrosProduto(g, VOL45, DATA)).entradasPreco;
    const outros = D(e.tributos.valor!).plus(e.despesasVariaveis.valor!).plus(e.condicaoPagamento.valor!).plus(e.despesasFixasRateadas!.valor!);
    for (const L of ["0.10", "0.15"]) {
      const p = calcularPrecos({ ...e, margemDesejada: { valor: L, status: "ficticia" } });
      expect(p.precoAlvo!.toFixed(6)).toBe(D(e.custo.valor!).div(D(1).minus(outros).minus(L)).toFixed(6));
    }
    // A DRE projetada não depende da meta (a meta só orienta o preço-alvo).
    expect(linha(await resultado(dinamica), "resultadoOperacional").eq(linha(base, "resultadoOperacional"))).toBe(true);
  });

  it("projeção de vendas alterada de 100 para 150 unidades: faturamento e CMV crescem 50%", async () => {
    await salvar(cabecalho(`INT-${ANO}-D`, dinamica), [{ produto_id: VOL45, quantidade: "150", desconto: "0" }]);
    const r = await resultado(dinamica);
    expect(linha(r, "faturamento").toFixed(2)).toBe(linha(base, "faturamento").times("1.5").toFixed(2));
    expect(linha(r, "cmv").toFixed(2)).toBe(linha(base, "cmv").times("1.5").toFixed(2));
    expect(linha(r, "despesasFixas").eq(linha(base, "despesasFixas"))).toBe(true);
    base = r;
  });

  it("capital operacional informado e depois substituído: rentabilidade = resultado ÷ capital do mês", async () => {
    await inserir("capital_operacional", { competencia: DATA, momento: "referencia", modo: "consolidado", capital_consolidado: "100000", criterio_avaliacao: "Teste de integração", ...QUALIDADE });
    let a = (await analisarRentabilidade(g, dinamica)).analise!;
    expect(D(a.capitalBase.valor!).toFixed(2)).toBe("100000.00");
    expect(D(a.retornoOperacional!).toFixed(8)).toBe(linha(base, "resultadoOperacional").div(100000).toFixed(8));
    const { error } = await g.from("capital_operacional").update({ ativo: false }).eq("competencia", DATA).eq("ativo", true);
    if (error) throw new Error(error.message);
    await inserir("capital_operacional", { competencia: DATA, momento: "referencia", modo: "consolidado", capital_consolidado: "200000", criterio_avaliacao: "Teste de integração (revisado)", ...QUALIDADE });
    a = (await analisarRentabilidade(g, dinamica)).analise!;
    expect(D(a.capitalBase.valor!).toFixed(2)).toBe("200000.00");
    expect(D(a.retornoOperacional!).toFixed(8)).toBe(linha(base, "resultadoOperacional").div(200000).toFixed(8));
  });

  it("fluxos de um investimento alterados: VPL e payback recalculados", async () => {
    const projeto = (id?: string) => ({
      ...(id ? { id } : {}),
      codigo: `INT-${ANO}`,
      nome: `Integração ${ANO}`,
      categoria: "outros",
      investimento_inicial: "1000",
      data_inicio: DATA,
      horizonte: 3,
      periodicidade: "mensal",
      modo_fluxo: "variavel",
      tma: "0.01",
      ...QUALIDADE,
    });
    const fluxos = (b: string) => [1, 2, 3].map((periodo) => ({ periodo, beneficio: b, custo: "0" }));
    const vplEsperado = (b: string) => [1, 2, 3].reduce((s, t) => s.plus(D(b).div(D("1.01").pow(t))), D(-1000));
    const filtros = (id: string) => ({ projeto: id, comparar: [], ajustes: {}, digitado: {}, erros: [] });

    const { data, error } = await g.rpc("salvar_investimento", { p_projeto: projeto(), p_fluxos: fluxos("500") });
    if (error) throw new Error(error.message);
    const id = String(data);
    let i = (await analisarInvestimentos(g, filtros(id))).selecionado!.indicadores;
    expect(D(i.vpl!).toFixed(2)).toBe(r2(vplEsperado("500")).toFixed(2));
    expect(i.paybackPeriodo).toBe(2);

    const r = await g.rpc("salvar_investimento", { p_projeto: projeto(id), p_fluxos: fluxos("400") });
    if (r.error) throw new Error(r.error.message);
    i = (await analisarInvestimentos(g, filtros(id))).selecionado!.indicadores;
    expect(D(i.vpl!).toFixed(2)).toBe(r2(vplEsperado("400")).toFixed(2));
    expect(i.paybackPeriodo).toBe(3);
  });

  it("histórico: a projeção congelada manteve preço e custo; o plano de 2027 não mudou", async () => {
    const c = await resultado(congelada);
    expect(linha(c, "faturamento").eq(linha(baseCongelada, "faturamento"))).toBe(true);
    expect(linha(c, "cmv").eq(linha(baseCongelada, "cmv"))).toBe(true);
    // Parâmetros de despesa continuam dinâmicos também na projeção congelada.
    expect(linha(c, "despesasFixas").minus(linha(baseCongelada, "despesasFixas")).toFixed(2)).toBe("1000.00");
    const h = await resultado(referenciaHistorica);
    expect(r2(h.indicadores.resultadoOperacional.valor!).toFixed(2)).toBe("-435.05");
  });
});
