import { describe, expect, it } from "vitest";
import {
  analisarSensibilidade,
  evolucaoCustos,
  comporCustoEfetivo,
  custoComDespesasUnitarias,
  projetarResultado,
  simularResultadoEmpresarial,
  type EntradaProjecaoComposicao,
  type EntradaProjecaoConsolidada,
  type ResultadoDRE,
  type ValorComOrigem,
} from "./index";

// Valores esperados calculados à parte (planilha / Python com decimal), nunca pelo próprio motor.
const v = (valor: string | null, status: "ficticia" | "pendente" = "ficticia"): ValorComOrigem => ({
  dado: { valor, status },
  origem: "teste",
});

function consolidado(over: Partial<EntradaProjecaoConsolidada> = {}): EntradaProjecaoConsolidada {
  return {
    modo: "consolidado",
    receitaBruta: v("200000"),
    descontos: v("0"),
    tributos: v("20000"),
    cmv: v("119000"),
    despesasVariaveis: v("6000"),
    taxasFinanceiras: v("5000"),
    despesasFixas: v("30000"),
    ...over,
  };
}

const linha = (r: ResultadoDRE, chave: string) => r.linhas.find((l) => l.chave === chave)!;
const fix = (d: { toFixed(n: number): string } | null, n = 2) => (d === null ? null : d.toFixed(n));

describe("DRE gerencial: cenário obrigatório (projeção agregada informada)", () => {
  const r = projetarResultado(consolidado());

  it("monta a cascata da DRE", () => {
    expect(fix(linha(r, "receitaBruta").valor)).toBe("200000.00");
    expect(fix(linha(r, "receitaLiquida").valor)).toBe("180000.00");
    expect(fix(linha(r, "lucroBruto").valor)).toBe("61000.00");
    expect(fix(linha(r, "margemContribuicao").valor)).toBe("50000.00");
    expect(fix(linha(r, "resultadoOperacional").valor)).toBe("20000.00");
  });

  it("calcula os indicadores sobre o faturamento (receita bruta)", () => {
    expect(fix(r.indicadores.margemContribuicaoPercentual.valor, 4)).toBe("0.2500");
    expect(fix(r.indicadores.margemOperacional.valor, 4)).toBe("0.1000");
    expect(fix(r.indicadores.pontoEquilibrio.valor)).toBe("120000.00");
    expect(fix(r.indicadores.margemSeguranca.valor)).toBe("80000.00");
    expect(fix(r.indicadores.margemSegurancaPercentual.valor, 4)).toBe("0.4000");
  });

  it("diferencia percentuais da receita bruta e da receita líquida", () => {
    const mc = linha(r, "margemContribuicao");
    expect(fix(mc.percentualFaturamento, 4)).toBe("0.2500");
    expect(fix(mc.percentualReceitaLiquida, 6)).toBe("0.277778"); // 50.000 ÷ 180.000
    expect(fix(r.indicadores.lucroBrutoPercentualReceitaLiquida.valor, 6)).toBe("0.338889"); // 61.000 ÷ 180.000
  });

  it("deduz as despesas fixas uma única vez e não apresenta lucro líquido", () => {
    expect(r.linhas.filter((l) => l.chave === "despesasFixas")).toHaveLength(1);
    expect(r.linhas.map((l) => l.chave)).not.toContain("lucroLiquido");
    expect(r.erros).toEqual([]);
  });
});

describe("Ponto de equilíbrio e margem de segurança: casos-limite", () => {
  it("margem de contribuição negativa: sem ponto de equilíbrio, com motivo", () => {
    const r = projetarResultado(consolidado({ cmv: v("180000") }));
    expect(r.indicadores.margemContribuicao.valor!.isNegative()).toBe(true);
    expect(r.indicadores.pontoEquilibrio.valor).toBeNull();
    expect(r.indicadores.pontoEquilibrio.motivo).toMatch(/negativa/);
    expect(r.indicadores.margemSeguranca.valor).toBeNull();
  });

  it("margem de contribuição nula", () => {
    const r = projetarResultado(consolidado({ cmv: v("169000") })); // 180.000 − 169.000 − 11.000 = 0
    expect(fix(r.indicadores.margemContribuicao.valor)).toBe("0.00");
    expect(r.indicadores.pontoEquilibrio.valor).toBeNull();
    expect(r.indicadores.pontoEquilibrio.motivo).toMatch(/nula/);
  });

  it("despesas fixas iguais a zero: equilíbrio zero, margem de segurança 100%, com aviso", () => {
    const r = projetarResultado(consolidado({ despesasFixas: v("0") }));
    expect(fix(r.indicadores.pontoEquilibrio.valor)).toBe("0.00");
    expect(fix(r.indicadores.margemSegurancaPercentual.valor, 4)).toBe("1.0000");
    expect(r.avisos.join(" ")).toMatch(/zero/);
  });

  it("margem de segurança negativa quando o faturamento fica abaixo do equilíbrio", () => {
    const r = projetarResultado(consolidado({ despesasFixas: v("60000") })); // PE = 240.000
    expect(fix(r.indicadores.pontoEquilibrio.valor)).toBe("240000.00");
    expect(fix(r.indicadores.margemSeguranca.valor)).toBe("-40000.00");
    expect(fix(r.indicadores.margemSegurancaPercentual.valor, 4)).toBe("-0.2000");
    expect(r.avisos.join(" ")).toMatch(/negativa/);
  });

  it("dado ausente nunca vira zero: indicadores dependentes ficam pendentes", () => {
    const r = projetarResultado(consolidado({ despesasFixas: v(null, "pendente") }));
    expect(r.indicadores.resultadoOperacional.valor).toBeNull();
    expect(r.indicadores.pontoEquilibrio.valor).toBeNull();
    expect(r.indicadores.margemContribuicao.valor).not.toBeNull();
    expect(r.qualidade.calculado).toBe(false); // a DRE como um todo fica incompleta
  });

  it("faturamento zero ou negativo é rejeitado", () => {
    const r = projetarResultado(consolidado({ receitaBruta: v("0") }));
    expect(r.indicadores.margemContribuicaoPercentual.valor).toBeNull();
    expect(r.indicadores.margemSegurancaPercentual.valor).toBeNull();
  });
});

function composicao(over: Partial<EntradaProjecaoComposicao> = {}): EntradaProjecaoComposicao {
  return {
    modo: "composicao",
    itens: [
      { codigo: "A", quantidade: "100", preco: v("500"), desconto: "0", custo: v("350") },
      { codigo: "B", quantidade: "50", preco: v("400"), desconto: "0.10", custo: v("280") },
    ],
    tributosPercentual: v("0.10"),
    despesasVariaveisPercentual: v("0.02"),
    despesasUnitarias: v("2.50"),
    modalidades: [
      { codigo: "pix", nome: "PIX", participacao: "0.4", taxa: { valor: "0", status: "ficticia" } },
      { codigo: "credito", nome: "Crédito", participacao: "0.6", taxa: { valor: "0.05", status: "ficticia" } },
    ],
    despesasFixas: v("5000"),
    ...over,
  };
}

describe("Projeção por composição de vendas", () => {
  const r = projetarResultado(composicao());

  it("consolida produtos, descontos e modalidades", () => {
    expect(fix(linha(r, "receitaBruta").valor)).toBe("70000.00");
    expect(fix(linha(r, "descontos").valor)).toBe("2000.00");
    expect(fix(linha(r, "faturamento").valor)).toBe("68000.00");
    expect(fix(linha(r, "tributos").valor)).toBe("6800.00");
    expect(fix(linha(r, "cmv").valor)).toBe("49000.00");
    expect(fix(linha(r, "lucroBruto").valor)).toBe("12200.00");
    // 1.360 percentuais + 150 un × R$ 2,50 = 375: cada despesa uma única vez
    expect(fix(linha(r, "despesasVariaveis").valor)).toBe("1735.00");
    expect(fix(linha(r, "taxasFinanceiras").valor)).toBe("2040.00"); // 68.000 × (0,4×0 + 0,6×5%)
    expect(fix(linha(r, "margemContribuicao").valor)).toBe("8425.00");
    expect(fix(linha(r, "resultadoOperacional").valor)).toBe("3425.00");
  });

  it("margem global ponderada pelo faturamento, não média simples do catálogo", () => {
    expect(fix(r.indicadores.margemContribuicaoPercentual.valor, 6)).toBe("0.123897");
    expect(fix(r.indicadores.pontoEquilibrio.valor)).toBe("40356.08");
    expect(fix(r.indicadores.margemSegurancaPercentual.valor, 6)).toBe("0.406528");
  });

  it("participações das modalidades precisam somar 100%", () => {
    const m = composicao().modalidades.map((x, i) => (i === 0 ? { ...x, participacao: "0.3" } : x));
    const r2 = projetarResultado(composicao({ modalidades: m }));
    expect(r2.erros.some((e) => /100%/.test(e.mensagem))).toBe(true);
    expect(r2.indicadores.margemContribuicao.valor).toBeNull();
  });

  it("custo ausente de um produto deixa o CMV pendente (não vira zero)", () => {
    const itens = composicao().itens.map((i) => (i.codigo === "B" ? { ...i, custo: v(null, "pendente") } : i));
    const r2 = projetarResultado(composicao({ itens }));
    expect(linha(r2, "cmv").valor).toBeNull();
    expect(r2.indicadores.resultadoOperacional.valor).toBeNull();
  });
});

describe("Simulador de resultado empresarial", () => {
  it("faturamento −10% mantém preços e despesas fixas (premissas explícitas)", () => {
    const s = simularResultadoEmpresarial(consolidado(), { faturamento: "-0.10" });
    // MC 50.000 × 0,9 = 45.000; RO = 15.000; PE inalterado
    expect(fix(s.simulado.indicadores.margemContribuicao.valor)).toBe("45000.00");
    expect(fix(s.simulado.indicadores.resultadoOperacional.valor)).toBe("15000.00");
    expect(fix(s.simulado.indicadores.pontoEquilibrio.valor)).toBe("120000.00");
    expect(s.premissas.length).toBeGreaterThan(0);
    const ro = s.diferencas.find((d) => d.chave === "resultadoOperacional")!;
    expect(fix(ro.diferenca)).toBe("-5000.00");
    expect(fix(ro.variacaoPercentual, 4)).toBe("-0.2500");
  });

  it("preço +5% com quantidades constantes: custos não mudam", () => {
    const s = simularResultadoEmpresarial(consolidado(), { preco: "0.05" });
    // fat 210.000; T 21.000; CMV 119.000; DV 6.300; taxas 5.250 → MC 58.450
    expect(fix(s.simulado.indicadores.faturamento.valor)).toBe("210000.00");
    expect(fix(s.simulado.indicadores.margemContribuicao.valor)).toBe("58450.00");
  });

  it("quantidade e faturamento juntos seriam dupla contagem do volume", () => {
    const s = simularResultadoEmpresarial(consolidado(), { quantidade: "0.1", faturamento: "0.1" });
    expect(s.erros.length).toBeGreaterThan(0);
  });

  it("não altera a entrada original (cadastros intactos)", () => {
    const e = consolidado();
    const antes = JSON.stringify(e);
    simularResultadoEmpresarial(e, { cmv: "0.2", despesasFixas: "0.5" });
    expect(JSON.stringify(e)).toBe(antes);
  });

  it("troca da composição das modalidades recalcula a taxa", () => {
    const pix = { ...composicao().modalidades[0]!, participacao: "1" };
    const s = simularResultadoEmpresarial(composicao(), {}, [pix]);
    expect(fix(s.simulado.linhas.find((l) => l.chave === "taxasFinanceiras")!.valor)).toBe("0.00");
  });
});

describe("Análise de sensibilidade", () => {
  const c = analisarSensibilidade(consolidado());
  const ro = (cod: string) => fix(c.find((x) => x.codigo === cod)!.resultado.indicadores.resultadoOperacional.valor);

  it("cobre os oito cenários com premissas constantes declaradas", () => {
    expect(c.map((x) => x.codigo)).toEqual(["fat-20", "fat-10", "base", "fat+10", "fat+20", "cmv+5", "fixas+10", "taxas-20"]);
    expect(c.every((x) => x.constantes.length > 0)).toBe(true);
  });

  it("resultados calculados à parte", () => {
    expect(ro("fat-20")).toBe("10000.00"); // 40.000 − 30.000
    expect(ro("base")).toBe("20000.00");
    expect(ro("fat+20")).toBe("30000.00");
    expect(ro("cmv+5")).toBe("14050.00"); // 20.000 − 5.950
    expect(ro("fixas+10")).toBe("17000.00");
    expect(ro("taxas-20")).toBe("21000.00");
  });
});

describe("Custo efetivo de aquisição", () => {
  it("exemplo do PO: 350 + 8 + 5 + 2 − 10 = 355", () => {
    const r = comporCustoEfetivo({ valorMercadoria: "350", frete: "8", tributosNaoRecuperaveis: "5", outrasDespesas: "2", descontoFornecedor: "10" });
    expect(r.erros).toEqual([]);
    expect(fix(r.custoEfetivo)).toBe("355.00");
  });

  it("componentes opcionais não são inventados; mercadoria é obrigatória para detalhar", () => {
    expect(fix(comporCustoEfetivo({ valorMercadoria: "350" }).custoEfetivo)).toBe("350.00");
    expect(comporCustoEfetivo({ valorMercadoria: "" }).custoEfetivo).toBeNull();
  });

  it("componentes negativos e custo final não positivo são rejeitados", () => {
    expect(comporCustoEfetivo({ valorMercadoria: "100", frete: "-1" }).custoEfetivo).toBeNull();
    expect(comporCustoEfetivo({ valorMercadoria: "100", descontoFornecedor: "60", creditosRecuperaveis: "40" }).custoEfetivo).toBeNull();
  });

  it("precisão decimal sem erro de ponto flutuante", () => {
    expect(comporCustoEfetivo({ valorMercadoria: "0.1", frete: "0.2" }).custoEfetivo!.toString()).toBe("0.3");
  });
});

describe("Despesas variáveis unitárias no custo do preço", () => {
  it("sem despesa unitária o custo é o mesmo da v0.9.0", () => {
    const c = { valor: "350", status: "ficticia" as const };
    expect(custoComDespesasUnitarias(c, [])).toBe(c);
  });

  it("soma cada despesa unitária uma única vez", () => {
    const r = custoComDespesasUnitarias({ valor: "350", status: "ficticia" }, [
      { valor: "2.50", status: "ficticia" },
      { valor: "1.25", status: "estimada" },
    ]);
    expect(r.valor).toBe("353.75");
  });

  it("despesa unitária pendente deixa o custo pendente", () => {
    const r = custoComDespesasUnitarias({ valor: "350", status: "ficticia" }, [{ valor: null, status: "pendente" }]);
    expect(r.valor).toBeNull();
    expect(r.status).toBe("pendente");
  });
});

describe("Evolução histórica dos custos", () => {
  it("variação absoluta e percentual entre registros, sem inventar lacunas", () => {
    const r = evolucaoCustos([
      { vigenciaInicio: "2027-01-01", custo: { valor: "355", status: "ficticia" } },
      { vigenciaInicio: "2026-01-01", custo: { valor: "350", status: "ficticia" } },
      { vigenciaInicio: "2027-06-01", custo: { valor: null, status: "pendente" } },
    ]);
    expect(r.map((x) => x.vigenciaInicio)).toEqual(["2026-01-01", "2027-01-01", "2027-06-01"]);
    expect(r[0]!.variacao).toBeNull();
    expect(fix(r[1]!.variacao)).toBe("5.00");
    expect(fix(r[1]!.variacaoPercentual, 6)).toBe("0.014286"); // 5 ÷ 350
    expect(r[2]!.custo).toBeNull();
    expect(r[2]!.variacao).toBeNull();
  });
});
