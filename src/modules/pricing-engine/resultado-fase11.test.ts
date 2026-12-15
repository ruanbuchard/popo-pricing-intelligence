import { describe, expect, it } from "vitest";
import {
  grauAlavancagemOperacional,
  projetarResultado,
  simularResultadoEmpresarial,
  Decimal,
  type EntradaProjecaoComposicao,
  type EntradaProjecaoConsolidada,
  type ResultadoDRE,
  type ValorComOrigem,
} from "./index";

// Valores esperados calculados à parte (à mão / Python decimal), nunca pelo próprio motor.
const v = (valor: string | null): ValorComOrigem => ({ dado: { valor, status: "ficticia" }, origem: "teste" });
const linha = (r: ResultadoDRE, chave: string) => r.linhas.find((l) => l.chave === chave)!;
const fix = (d: { toFixed(n: number): string } | null, n = 2) => (d === null ? null : d.toFixed(n));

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

const consolidado: EntradaProjecaoConsolidada = {
  modo: "consolidado",
  receitaBruta: v("200000"),
  descontos: v("0"),
  tributos: v("20000"),
  cmv: v("119000"),
  despesasVariaveis: v("6000"),
  taxasFinanceiras: v("5000"),
  despesasFixas: v("30000"),
};

describe("F10-R03: a DRE fecha ao centavo", () => {
  // 1 un × R$ 100,05; tributos 10% = 10,005 → 10,01; despesas 2% = 2,001 → 2,00;
  // taxa 3,33% = 3,331665 → 3,33. RL 90,04; LB 40,04; MC 34,71; RO 4,71.
  const r = projetarResultado(
    composicao({
      itens: [{ codigo: "A", quantidade: "1", preco: v("100.05"), desconto: "0", custo: v("50") }],
      despesasUnitarias: v("0"),
      modalidades: [{ codigo: "pix", nome: "PIX", participacao: "1", taxa: { valor: "0.0333", status: "ficticia" } }],
      despesasFixas: v("30"),
    }),
  );

  it("arredonda cada linha-base para centavos, meio para cima", () => {
    expect(linha(r, "tributos").valor!.toString()).toBe("10.01");
    expect(linha(r, "despesasVariaveis").valor!.toString()).toBe("2");
    expect(linha(r, "taxasFinanceiras").valor!.toString()).toBe("3.33");
  });

  it("subtotais saem das linhas exibidas, sem diferença de centavo", () => {
    expect(fix(linha(r, "receitaLiquida").valor)).toBe("90.04");
    expect(fix(linha(r, "lucroBruto").valor)).toBe("40.04");
    expect(fix(linha(r, "margemContribuicao").valor)).toBe("34.71");
    expect(fix(linha(r, "resultadoOperacional").valor)).toBe("4.71");
    const mc = linha(r, "margemContribuicao").valor!;
    const df = linha(r, "despesasFixas").valor!;
    expect(mc.minus(df).eq(linha(r, "resultadoOperacional").valor!)).toBe(true);
  });

  it("nenhuma linha tem mais de duas casas decimais", () => {
    for (const l of r.linhas) expect(l.valor!.decimalPlaces()).toBeLessThanOrEqual(2);
  });
});

describe("F10-R04: grau de alavancagem operacional", () => {
  it("cenário obrigatório: MC 50.000 ÷ RO 20.000 = 2,5", () => {
    const g = grauAlavancagemOperacional(new Decimal(50000), new Decimal(20000));
    expect(g.situacao).toBe("positivo");
    expect(g.valor!.toString()).toBe("2.5");
    expect(g.explicacao).toContain("mesma estrutura de custos");
  });

  it("vem na DRE do cenário de referência", () => {
    const r = projetarResultado(consolidado);
    expect(r.alavancagem.valor!.toString()).toBe("2.5");
  });

  it("resultado nulo: GAO não definido", () => {
    const g = grauAlavancagemOperacional(new Decimal(30000), new Decimal(0));
    expect(g.situacao).toBe("nulo");
    expect(g.valor).toBeNull();
  });

  it("resultado negativo: não é apresentado como multiplicador", () => {
    const g = grauAlavancagemOperacional(new Decimal(29564.96), new Decimal(-435.04));
    expect(g.situacao).toBe("negativo");
    expect(g.valor).toBeNull();
    expect(g.explicacao).toContain("não deve ser lida como multiplicador");
  });

  it("dados ausentes: indisponível", () => {
    expect(grauAlavancagemOperacional(null, new Decimal(1)).situacao).toBe("indisponivel");
  });

  it("confere o GAO com a sensibilidade: +10% de volume altera o RO em ~25%", () => {
    const base = projetarResultado(consolidado);
    const s = simularResultadoEmpresarial(consolidado, { faturamento: "0.10" });
    const varRO = s.simulado.indicadores.resultadoOperacional.valor!.div(base.indicadores.resultadoOperacional.valor!).minus(1);
    expect(varRO.toString()).toBe("0.25"); // 2,5 × 10%
  });
});

describe("F10-R02: comportamento das despesas nas simulações", () => {
  // Base: fat 68.000; tributos 6.800; CMV 49.000; DV 1.360 (%) + 375 (150 un × 2,50); taxas 2.040; DF 5.000.
  it("aumento de preço com quantidade constante não altera CMV, despesas por unidade nem fixas", () => {
    const s = simularResultadoEmpresarial(composicao(), { preco: "0.10" }).simulado;
    expect(fix(linha(s, "faturamento").valor)).toBe("74800.00");
    expect(fix(linha(s, "tributos").valor)).toBe("7480.00");
    expect(fix(linha(s, "cmv").valor)).toBe("49000.00");
    expect(fix(linha(s, "despesasVariaveis").valor)).toBe("1871.00"); // 1.496 + 375
    expect(fix(linha(s, "taxasFinanceiras").valor)).toBe("2244.00");
    expect(fix(linha(s, "despesasFixas").valor)).toBe("5000.00");
  });

  it("aumento de quantidade altera os componentes que dependem do volume", () => {
    const s = simularResultadoEmpresarial(composicao(), { quantidade: "0.10" }).simulado;
    expect(fix(linha(s, "faturamento").valor)).toBe("74800.00");
    expect(fix(linha(s, "cmv").valor)).toBe("53900.00");
    expect(fix(linha(s, "despesasVariaveis").valor)).toBe("1908.50"); // 1.496 + 412,50
    expect(fix(linha(s, "despesasFixas").valor)).toBe("5000.00");
  });

  it("projeção agregada mantém a simplificação identificada", () => {
    const s = simularResultadoEmpresarial(consolidado, { preco: "0.10" });
    expect(fix(linha(s.simulado, "cmv").valor)).toBe("119000.00");
    expect(fix(linha(s.simulado, "despesasVariaveis").valor)).toBe("6600.00");
    expect(s.premissas.some((p) => p.includes("Projeção consolidada"))).toBe(true);
  });

  it("modalidades que não somam 100% são recusadas", () => {
    const r = projetarResultado(
      composicao({
        modalidades: [
          { codigo: "pix", nome: "PIX", participacao: "0.4", taxa: { valor: "0", status: "ficticia" } },
          { codigo: "credito", nome: "Crédito", participacao: "0.59", taxa: { valor: "0.05", status: "ficticia" } },
        ],
      }),
    );
    expect(r.erros.some((e) => e.mensagem.includes("precisam somar 100%"))).toBe(true);
    expect(r.indicadores.margemContribuicao.valor).toBeNull();
  });
});
