import { describe, expect, it } from "vitest";
import { type Dado, type ProdutoParaPainel, montarPainel, ordenarRanking } from "./index";

/**
 * Fase 07: valores esperados calculados à parte (script Python com decimal,
 * fora do motor) a partir da carga fictícia: T 10%, V 3%, F 15%, L 10%.
 * Médias são aritméticas simples; nada é ponderado por vendas.
 */
const f = (valor: string, status: Dado["status"] = "ficticia"): Dado => ({ valor, status });
const pend = (motivo: string): Dado => ({ valor: null, status: "pendente", motivo });

// código, aquisição, reposição, preço de tabela
const CATALOGO: Array<[string, string, string, string, string]> = [
  ["VOL-45", "280", "290", "400", "automotiva"],
  ["VOL-50", "300", "312", "430", "automotiva"],
  ["VOL-60", "350", "365", "500", "automotiva"],
  ["KRO-60E", "420", "436", "600", "automotiva"],
  ["KRO-70", "390", "405", "560", "automotiva"],
  ["KRO-75A", "610", "640", "880", "automotiva"],
  ["TEN-90", "520", "545", "750", "automotiva"],
  ["TEN-M5", "85", "90", "130", "motocicleta"],
  ["VOL-M8", "120", "126", "180", "motocicleta"],
];

function catalogo(g = "0.025", base: 1 | 2 = 1, extra: Partial<ProdutoParaPainel["entradas"]> = {}): ProdutoParaPainel[] {
  const ps: ProdutoParaPainel[] = CATALOGO.map(([codigo, aq, rep, preco, categoria]) => ({
    id: codigo,
    codigo,
    nome: codigo,
    categoria,
    fornecedor: null,
    entradas: {
      custo: f(base === 1 ? aq : rep),
      precoTabela: f(preco),
      tributos: f("0.10"),
      despesasVariaveis: f("0.03"),
      condicaoPagamento: f(g),
      despesasFixasRateadas: f("0.15", "estimada"),
      margemDesejada: f("0.10"),
      ...extra,
    },
  }));
  // TEN-100: custo e preço pendentes.
  ps.push({
    id: "TEN-100", codigo: "TEN-100", nome: "TEN-100", categoria: "automotiva", fornecedor: null,
    entradas: { ...ps[0]!.entradas, custo: pend("Aguardando cotação"), precoTabela: pend("Sem preço de tabela") },
  });
  return ps;
}

describe("Fase 07: dashboard (crédito à vista, custo de aquisição)", () => {
  const p = montarPainel(catalogo());
  const i = p.indicadores;

  it("cards 1 a 4: contagens", () => {
    expect(i.produtosAtivos).toBe(10);
    expect(i.produtosComPendencias).toBe(1);
    // VOL-45, VOL-50, VOL-60, KRO-60E e KRO-70 têm MO < 0 no preço de tabela.
    expect(i.abaixoEquilibrio).toEqual({ quantidade: 5, avaliados: 9 });
    expect(i.abaixoAlvo).toEqual({ quantidade: 9, avaliados: 9 });
  });

  it("card 5: média aritmética simples da MC% em 9 produtos; TEN-100 fora da média, não como zero", () => {
    const m = i.margemContribuicaoMedia;
    expect(m.considerados).toBe(9);
    expect(m.excluidos).toBe(1);
    // Esperado: 0,15598544865986726...
    expect(m.valor!.toFixed(10)).toBe("0.1559854487");
    expect(m.qualidade!.status).toBe("ficticia");
  });

  it("card 6: reajuste médio só entre os abaixo do alvo com dados", () => {
    const r = i.reajusteMedio;
    expect(r.considerados).toBe(9);
    // Esperado: 0,15802381582242047...
    expect(r.valor!.toFixed(10)).toBe("0.1580238158");
  });

  it("gráfico 03: mesmo conjunto de 9 produtos em 0%, 7% e 10%", () => {
    expect(p.descontos.considerados).toBe(9);
    expect(p.descontos.excluidos).toBe(1);
    expect(p.descontos.cenarios.map((c) => c.margemContribuicaoMedia!.toFixed(10))).toEqual(["0.1559854487", "0.1041241383", "0.0794282763"]);
  });

  it("gráfico 04: distribuição mutuamente exclusiva soma o total", () => {
    const d = Object.fromEntries(p.distribuicao.map((x) => [x.classificacao, x.quantidade]));
    expect(d).toEqual({
      dados_insuficientes: 1,
      contribuicao_negativa: 0,
      contribuicao_nula: 0,
      contribuicao_insuficiente: 5,
      abaixo_meta: 4,
      atinge_meta: 0,
    });
    expect(p.distribuicao.reduce((s, x) => s + x.quantidade, 0)).toBe(i.produtosAtivos);
  });

  it("valores por produto (VOL-60) vêm do motor", () => {
    const v = p.produtos.find((x) => x.codigo === "VOL-60")!;
    expect(v.custo!.toFixed(2)).toBe("350.00");
    expect(v.precoAlvo!.toFixed(2)).toBe("588.24");
    expect(v.equilibrioOperacional!.toFixed(2, 2)).toBe("503.60");
    expect(v.margemContribuicao!.toFixed(2)).toBe("72.50");
    expect(v.reajusteNecessario!.toFixed(6)).toBe("0.176480");
  });

  it("TEN-100: indicadores em branco, sem NaN e sem zero", () => {
    const t = p.produtos.find((x) => x.codigo === "TEN-100")!;
    expect(t.classificacao).toBe("dados_insuficientes");
    expect([t.custo, t.precoAtual, t.margemContribuicao, t.reajusteNecessario]).toEqual([null, null, null, null]);
    expect(t.abaixoAlvo).toBeNull();
    expect(t.faltantes.length).toBeGreaterThan(0);
  });

  it("alertas sem redundância: cada produto só na situação mais grave", () => {
    const por = Object.fromEntries(p.alertas.map((a) => [a.tipo, a.produtos]));
    expect(por.abaixo_equilibrio).toEqual(["VOL-45", "VOL-50", "VOL-60", "KRO-60E", "KRO-70"]);
    expect(por.abaixo_alvo).toEqual(["KRO-75A", "TEN-90", "TEN-M5", "VOL-M8"]);
    expect(por.dados_pendentes).toEqual(["TEN-100"]);
    expect(por.contribuicao_negativa).toBeUndefined();
    const todos = p.alertas.filter((a) => a.tipo !== "dados_pendentes").flatMap((a) => a.produtos);
    expect(new Set(todos).size).toBe(todos.length);
  });
});

describe("Fase 07: filtros mudam o resultado sem misturar cenários", () => {
  it("PIX (G = 0): todos abaixo da meta, nenhum abaixo do equilíbrio", () => {
    const p = montarPainel(catalogo("0"));
    expect(p.indicadores.abaixoEquilibrio.quantidade).toBe(0);
    expect(p.indicadores.margemContribuicaoMedia.valor!.toFixed(10)).toBe("0.1809854487");
    expect(p.indicadores.reajusteMedio.valor!.toFixed(10)).toBe("0.1113255545");
    expect(p.descontos.cenarios.map((c) => c.margemContribuicaoMedia!.toFixed(10))).toEqual(["0.1809854487", "0.1291241383", "0.1044282763"]);
  });

  it("custo de reposição: 8 abaixo do equilíbrio, 1 abaixo da meta", () => {
    const p = montarPainel(catalogo("0.025", 2));
    const d = Object.fromEntries(p.distribuicao.map((x) => [x.classificacao, x.quantidade]));
    expect([d.contribuicao_insuficiente, d.abaixo_meta]).toEqual([8, 1]);
    expect(p.indicadores.margemContribuicaoMedia.valor!.toFixed(10)).toBe("0.1253656184");
    expect(p.indicadores.reajusteMedio.valor!.toFixed(10)).toBe("0.2094880018");
  });
});

describe("Fase 07: classificações extremas e parâmetros ausentes", () => {
  it("contribuição negativa e nula entram em alertas próprios e na distribuição", () => {
    const base = catalogo().slice(0, 1)[0]!;
    const neg = { ...base, id: "NEG", codigo: "NEG", entradas: { ...base.entradas, custo: f("400"), precoTabela: f("400") } };
    // MC nula: C = P × (1 − 0,155) → 84,50 com P 100
    const nula = { ...base, id: "NUL", codigo: "NUL", entradas: { ...base.entradas, custo: f("84.5"), precoTabela: f("100") } };
    const p = montarPainel([neg, nula]);
    const d = Object.fromEntries(p.distribuicao.map((x) => [x.classificacao, x.quantidade]));
    expect([d.contribuicao_negativa, d.contribuicao_nula]).toEqual([1, 1]);
    expect(p.alertas.map((a) => a.tipo)).toEqual(["contribuicao_negativa", "contribuicao_nula"]);
    // Ambos também abaixo do equilíbrio e do alvo: cards não são exclusivos.
    expect(p.indicadores.abaixoEquilibrio.quantidade).toBe(2);
    expect(p.indicadores.abaixoAlvo.quantidade).toBe(2);
  });

  it("margem desejada ausente: alerta de parâmetro único; MC média continua válida", () => {
    const p = montarPainel(catalogo("0.025", 1, { margemDesejada: pend("Metas de rentabilidade sem vigência") }));
    expect(p.alertas.filter((a) => a.tipo === "parametro_ausente").map((a) => a.titulo)).toEqual(["Parâmetro ausente: Margem operacional desejada (L)"]);
    expect(p.indicadores.margemContribuicaoMedia.considerados).toBe(9);
    expect(p.indicadores.reajusteMedio.valor).toBeNull();
    expect(p.indicadores.reajusteMedio.considerados).toBe(0);
    expect(p.indicadores.abaixoEquilibrio.quantidade).toBe(5);
  });

  it("parâmetro inválido vira alerta, sem NaN", () => {
    const p = montarPainel(catalogo("0.025", 1, { tributos: f("abc") }));
    expect(p.alertas.some((a) => a.tipo === "parametro_invalido")).toBe(true);
    expect(p.indicadores.margemContribuicaoMedia.valor).toBeNull();
  });

  it("lista vazia: nada inventado", () => {
    const p = montarPainel([]);
    expect(p.indicadores.produtosAtivos).toBe(0);
    expect(p.indicadores.margemContribuicaoMedia).toMatchObject({ valor: null, considerados: 0 });
    expect(p.alertas).toEqual([]);
  });
});

describe("Fase 07: ranking", () => {
  const p = montarPainel(catalogo());
  it("maior risco: abaixo do equilíbrio primeiro (pior resultado operacional), dados insuficientes depois da meta", () => {
    const c = ordenarRanking(p.produtos, "risco").map((r) => r.codigo);
    // MO: KRO-60E −3,00; VOL-60 −2,50; VOL-45 −2,00; VOL-50 −1,15; KRO-70 −0,80
    expect(c.slice(0, 5)).toEqual(["KRO-60E", "VOL-60", "VOL-45", "VOL-50", "KRO-70"]);
    expect(c.at(-1)).toBe("TEN-100");
  });
  it("maior reajuste: VOL-60 (17,648%) antes de VOL-45 (17,6475%); pendente no fim", () => {
    const c = ordenarRanking(p.produtos, "reajuste").map((r) => r.codigo);
    expect(c.slice(0, 3)).toEqual(["KRO-60E", "VOL-60", "VOL-45"]);
    expect(c.at(-1)).toBe("TEN-100");
  });
  it("menor e maior margem de contribuição %", () => {
    expect(ordenarRanking(p.produtos, "maior_margem")[0]!.codigo).toBe("TEN-M5");
    const menor = ordenarRanking(p.produtos, "menor_margem").map((r) => r.codigo);
    expect(menor.slice(0, 3)).toEqual(["KRO-60E", "VOL-45", "VOL-60"]);
    expect(menor.at(-1)).toBe("TEN-100");
  });
});
