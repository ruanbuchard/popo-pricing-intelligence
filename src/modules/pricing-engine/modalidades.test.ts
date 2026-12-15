import { describe, expect, it } from "vitest";
import { type Dado, compararCondicoes, percentualVariavelDe, precificarPorModalidade, simularDesconto } from "./index";

/**
 * Precificação por modalidade de recebimento. Valores esperados vêm da tabela
 * da especificação de 14/12/2026 (calculados fora do motor): VOL-60, custo de
 * aquisição 350, T 10%, V 3%, F 15%, L 10%. Só G muda entre as linhas.
 */
const f = (valor: string, status: Dado["status"] = "ficticia"): Dado => ({ valor, status });
const pend = (motivo: string): Dado => ({ valor: null, status: "pendente", motivo });

const BASE = {
  custo: f("350"),
  tributos: f("0.10"),
  despesasVariaveis: f("0.03"),
  despesasFixasRateadas: f("0.15", "estimada"),
  margemDesejada: f("0.10"),
};
const MODALIDADES = [
  { codigo: "PIX", nome: "PIX", taxa: f("0") },
  { codigo: "DEBITO", nome: "Débito", taxa: f("0.012") },
  { codigo: "CREDITO-VISTA", nome: "Crédito à vista", taxa: f("0.025") },
  { codigo: "CREDITO-3X", nome: "Crédito 3x", taxa: f("0.04") },
  { codigo: "CREDITO-6X", nome: "Crédito 6x", taxa: f("0.06") },
  { codigo: "CREDITO-10X", nome: "Crédito 10x", taxa: f("0.09") },
];
const ESPERADO: Record<string, [string, string, string]> = {
  PIX: ["402.30", "486.12", "564.52"],
  DEBITO: ["407.93", "494.36", "575.66"],
  "CREDITO-VISTA": ["414.21", "503.60", "588.24"],
  "CREDITO-3X": ["421.69", "514.71", "603.45"],
  "CREDITO-6X": ["432.10", "530.31", "625.00"],
  "CREDITO-10X": ["448.72", "555.56", "660.38"],
};

describe("Precificação por modalidade de recebimento", () => {
  const linhas = precificarPorModalidade(BASE, MODALIDADES, "CREDITO-VISTA");
  const por = Object.fromEntries(linhas.map((l) => [l.codigo, l]));

  it.each(Object.entries(ESPERADO))("%s: limite, equilíbrio operacional e preço-alvo da tabela de referência", (codigo, [pec, peo, alvo]) => {
    const l = por[codigo]!;
    expect(l.limiteCoberturaVariavel!.toFixed(2)).toBe(pec);
    expect(l.equilibrioOperacional!.toFixed(2)).toBe(peo);
    expect(l.precoAlvo!.toFixed(2)).toBe(alvo);
  });

  it("custo de aquisição é o mesmo em todas as modalidades (a taxa não entra no custo)", () => {
    expect(new Set(linhas.map((l) => l.custo!.toFixed(2)))).toEqual(new Set(["350.00"]));
    // A taxa só aparece no percentual variável da venda: Var = T + V + G.
    expect(por["CREDITO-10X"]!.precos.percentualVariavel!.toString()).toBe("0.22");
    expect(por.PIX!.precos.percentualVariavel!.toString()).toBe("0.13");
  });

  it("arredonda os limites para cima: nunca abaixo do valor matemático", () => {
    for (const l of linhas) {
      expect(l.limiteCoberturaVariavel!.gte(l.precos.precoEquilibrioContribuicao!)).toBe(true);
      expect(l.equilibrioOperacional!.gte(l.precos.precoEquilibrioOperacional!)).toBe(true);
      expect(l.precoAlvo!.gte(l.precos.precoAlvo!)).toBe(true);
    }
    // PIX: 350 / 0,72 = 486,111… → 486,12 (meio para cima daria 486,11).
    expect(por.PIX!.precos.precoEquilibrioOperacional!.toFixed(2, 4)).toBe("486.11");
  });

  it("diferença do preço-alvo contra a condição de referência", () => {
    expect(por["CREDITO-VISTA"]!.ehReferencia).toBe(true);
    expect(por["CREDITO-VISTA"]!.diferencaReferencia!.toFixed(2)).toBe("0.00");
    // 564,52 − 588,24 = −23,72; 660,38 − 588,24 = 72,14 (72,14 / 588,24 = 12,26%)
    expect(por.PIX!.diferencaReferencia!.toFixed(2)).toBe("-23.72");
    expect(por["CREDITO-10X"]!.diferencaReferencia!.toFixed(2)).toBe("72.14");
    expect(por["CREDITO-10X"]!.diferencaReferenciaPercentual!.toFixed(4)).toBe("0.1226");
  });

  it("taxa ausente deixa só aquela linha pendente, sem virar zero", () => {
    const r = precificarPorModalidade(BASE, [...MODALIDADES, { codigo: "OUTRA", nome: "Outra", taxa: pend("sem taxa cadastrada") }], "CREDITO-VISTA");
    const outra = r.find((l) => l.codigo === "OUTRA")!;
    expect(outra.limiteCoberturaVariavel).toBeNull();
    expect(outra.precoAlvo).toBeNull();
    expect(outra.diferencaReferencia).toBeNull();
    expect(outra.qualidade.alvo.faltantes.length).toBeGreaterThan(0);
    expect(r.find((l) => l.codigo === "PIX")!.precoAlvo!.toFixed(2)).toBe("564.52");
  });

  it("sem referência vigente não inventa diferença", () => {
    const r = precificarPorModalidade(BASE, MODALIDADES, null);
    expect(r.every((l) => l.diferencaReferencia === null)).toBe(true);
  });

  it("custo ausente bloqueia todas as linhas, sem NaN", () => {
    const r = precificarPorModalidade({ ...BASE, custo: pend("sem custo") }, MODALIDADES, "CREDITO-VISTA");
    expect(r.every((l) => l.precoAlvo === null && l.custo === null)).toBe(true);
  });
});

describe("Isolamento dos efeitos: desconto x taxa de recebimento", () => {
  it("desconto: mesma modalidade, só o desconto muda (taxa constante)", () => {
    const Var = percentualVariavelDe({ ...BASE, condicaoPagamento: f("0.025") });
    const s0 = simularDesconto({ precoTabela: f("500"), custo: f("350"), percentualVariavel: Var, limiteVendedor: null, desconto: "0" });
    const s10 = simularDesconto({ precoTabela: f("500"), custo: f("350"), percentualVariavel: Var, limiteVendedor: null, desconto: "0.10" });
    // MC 0% = 500 × 0,845 − 350 = 72,50; MC 10% = 450 × 0,845 − 350 = 30,25
    expect(s0.margemContribuicao!.toFixed(2)).toBe("72.50");
    expect(s10.margemContribuicao!.toFixed(2)).toBe("30.25");
  });

  it("preço uniforme: mesmo preço, só a taxa muda (o custo não muda)", () => {
    const linhas = compararCondicoes(
      { precoTabela: f("500"), custo: f("350"), desconto: "0", limiteVendedor: null, tributos: f("0.10"), despesasVariaveis: f("0.03"), despesasFixasRateadas: f("0.15", "estimada") },
      MODALIDADES,
      "CREDITO-VISTA",
    );
    expect(new Set(linhas.map((l) => l.simulacao.precoCobrado!.toFixed(2)))).toEqual(new Set(["500.00"]));
    const por = Object.fromEntries(linhas.map((l) => [l.codigo, l]));
    // PIX: 500 × 0,87 − 350 = 85,00; 10x: 500 × 0,78 − 350 = 40,00
    expect(por.PIX!.simulacao.margemContribuicao!.toFixed(2)).toBe("85.00");
    expect(por["CREDITO-10X"]!.simulacao.margemContribuicao!.toFixed(2)).toBe("40.00");
    // Resultado operacional estimado no 10x: 40 − 0,15 × 500 = −35,00
    expect(por["CREDITO-10X"]!.simulacao.resultadoOperacional!.toFixed(2)).toBe("-35.00");
  });
});
