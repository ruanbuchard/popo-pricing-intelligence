import { describe, expect, it } from "vitest";
import { calcularCapitalOperacional, calcularRentabilidade, capitalBase, Decimal, type Dado } from "./index";

// Valores esperados calculados à parte (à mão / Python decimal).
const d = (valor: string | null): Dado => ({ valor, status: valor === null ? "pendente" : "ficticia" });
const cenario = () =>
  calcularCapitalOperacional({
    modo: "detalhado",
    ativos: { estoque: d("200000"), contasReceber: d("40000"), disponibilidades: d("30000"), equipamentos: d("50000"), instalacoes: d("30000"), veiculos: d("60000"), outrosAtivos: d("0") },
    passivos: { fornecedores: d("90000"), outrosPassivos: d("0") },
  });

describe("Capital operacional (cenário obrigatório)", () => {
  it("370.000 de ativos − 90.000 de fornecedores = 320.000", () => {
    const c = cenario();
    expect(c.totalAtivos!.toString()).toBe("410000");
    expect(c.capitalOperacional!.toString()).toBe("320000");
  });
  it("campo ausente não vira zero", () => {
    const c = calcularCapitalOperacional({
      modo: "detalhado",
      ativos: { estoque: d("200000"), contasReceber: d(null), disponibilidades: d("30000"), equipamentos: d("0"), instalacoes: d("0"), veiculos: d("0"), outrosAtivos: d("0") },
      passivos: { fornecedores: d("90000"), outrosPassivos: d("0") },
    });
    expect(c.capitalOperacional).toBeNull();
    expect(c.faltantes).toContain("Contas a receber operacionais");
  });
  it("capital negativo ou zero: retorno não é interpretado", () => {
    const c = calcularCapitalOperacional({ modo: "consolidado", capitalInformado: d("0") });
    expect(c.capitalOperacional).toBeNull();
    const base = capitalBase(c, null);
    expect(base.valor).toBeNull();
  });
});

describe("Rentabilidade operacional", () => {
  const r = calcularRentabilidade({ faturamento: new Decimal(200000), margemContribuicao: new Decimal(50000), resultadoOperacional: new Decimal(20000), capital: capitalBase(cenario(), null) });
  it("retorno mensal 6,25%; margem 10%; giro 0,625", () => {
    expect(r.retornoOperacional!.toString()).toBe("0.0625");
    expect(r.margemOperacional!.toString()).toBe("0.1");
    expect(r.giroCapital!.toString()).toBe("0.625");
    expect(r.decomposicaoConfere).toBe(true);
  });
  it("anual simples 75% só com a premissa explícita", () => {
    expect(r.retornoAnualSimples!.toString()).toBe("0.75");
    expect(r.premissas.join(" ")).toContain("12 resultados mensais iguais");
  });
  it("uma só posição é referência, não capital médio", () => {
    expect(capitalBase(cenario(), null).tipo).toBe("referencia");
  });
  it("capital médio = (inicial + final) ÷ 2", () => {
    const fim = calcularCapitalOperacional({ modo: "consolidado", capitalInformado: d("360000") });
    const b = capitalBase(cenario(), fim);
    expect(b.tipo).toBe("medio");
    expect(b.valor!.toString()).toBe("340000");
  });
  it("sem capital: indisponível com motivo", () => {
    const x = calcularRentabilidade({ faturamento: new Decimal(1), margemContribuicao: new Decimal(1), resultadoOperacional: new Decimal(1), capital: capitalBase(null, null) });
    expect(x.retornoOperacional).toBeNull();
    expect(x.motivo).toBeTruthy();
  });
});
