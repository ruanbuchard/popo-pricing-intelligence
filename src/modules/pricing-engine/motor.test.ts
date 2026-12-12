import { describe, expect, it } from "vitest";
import {
  type Dado,
  type EntradasPreco,
  arredondar,
  calcularPercentualFixo,
  calcularPrecos,
  dadoPendente,
  dec,
  formatarMarkup,
  formatarMoeda,
  formatarPercentual,
  margemContribuicao,
  margemMediaPonderada,
  piorStatus,
  pontoEquilibrio,
  selecionarVigente,
  simularDesconto,
  somarComponentes,
  verificarNovaVigencia,
} from "./index";

// Casos de teste de referência da FINANCIAL_METHODOLOGY.md (valores fictícios).
// CT-REF: C = 100; T = 10%; V = 3%; G = 2% (Var = 15%); F = 15%; L = 10%.
const conf = (valor: string | number | null): Dado => ({ valor, status: "confirmada" });
const REF: EntradasPreco = {
  custo: conf("100"),
  tributos: conf("0.10"),
  despesasVariaveis: conf("0.03"),
  condicaoPagamento: conf("0.02"),
  despesasFixasRateadas: conf("0.15"),
  margemDesejada: conf("0.10"),
};
const ref = calcularPrecos(REF);
const moeda = (v: unknown) => formatarMoeda(v as never);

describe("Preços de referência (CT-01 a CT-05)", () => {
  it("CT-01: preço de equilíbrio da contribuição = R$ 117,65", () => {
    expect(moeda(ref.precoEquilibrioContribuicao)).toBe("R$ 117,65");
  });
  it("CT-02: preço de equilíbrio operacional = R$ 142,86", () => {
    expect(moeda(ref.precoEquilibrioOperacional)).toBe("R$ 142,86");
  });
  it("CT-03: preço-alvo R$ 166,67 e markup multiplicador 1,6667", () => {
    expect(moeda(ref.precoAlvo)).toBe("R$ 166,67");
    expect(formatarMarkup(ref.markupMultiplicador!)).toBe("1,6667");
  });
  it("CT-04: margem de contribuição no preço-alvo = R$ 41,67 (25,00%)", () => {
    expect(moeda(ref.margemContribuicaoAlvo)).toBe("R$ 41,67");
    expect(formatarPercentual(ref.margemContribuicaoAlvoPercentual!)).toBe("25,00%");
  });
  it("CT-05: margem operacional no preço-alvo = R$ 16,67", () => {
    expect(moeda(ref.margemOperacionalAlvo)).toBe("R$ 16,67");
  });
  it("resultado definitivo, sem erros, com memória de cálculo", () => {
    expect(ref.situacao).toBe("definitivo");
    expect(ref.erros).toEqual([]);
    expect(ref.memoria.map((l) => l.formula)).toContain("Palvo = C / MD");
  });
});

describe("Descontos (CT-06 a CT-09, CT-13, CT-14)", () => {
  const Ptab = ref.precoAlvo!;
  const base = { precoTabela: Ptab, custo: "100", percentualVariavel: "0.15" };

  it("CT-06: desconto de 10%", () => {
    const r = simularDesconto({ ...base, desconto: "0.10" });
    expect(moeda(r.precoComDesconto)).toBe("R$ 150,00");
    expect(moeda(r.margemContribuicao)).toBe("R$ 27,50");
    expect(formatarPercentual(r.margemContribuicaoPercentual!)).toBe("18,33%");
    expect(formatarPercentual(r.perdaMargem!)).toBe("34,00%");
    expect(formatarPercentual(r.volumeAdicional!)).toBe("51,52%");
  });
  it("CT-07: crédito parcelado com G = 5% substitui G, não soma", () => {
    const r = simularDesconto({
      ...base,
      desconto: "0.10",
      percentualVariavel: "0.18", // 10% + 3% + 5%
      percentualVariavelTabela: "0.15",
    });
    expect(moeda(r.margemContribuicao)).toBe("R$ 23,00");
    expect(formatarPercentual(r.margemContribuicaoPercentual!)).toBe("15,33%");
  });
  it("CT-08: desconto de 25%", () => {
    const r = simularDesconto({ ...base, desconto: "0.25" });
    expect(moeda(r.precoComDesconto)).toBe("R$ 125,00");
    expect(moeda(r.margemContribuicao)).toBe("R$ 6,25");
    expect(r.abaixoDoEquilibrio).toBe(false);
  });
  it("CT-09: desconto de 30% fica abaixo do equilíbrio e é bloqueado para o Vendedor", () => {
    const r = simularDesconto({ ...base, desconto: "0.30" });
    expect(moeda(r.precoComDesconto)).toBe("R$ 116,67");
    expect(r.abaixoDoEquilibrio).toBe(true);
    expect(r.aprovadoParaVendedor).toBe(false);
    expect(r.impossivelCompensar).toBe(true);
  });
  it("CT-13: desconto de 0% mantém o preço de tabela", () => {
    const r = simularDesconto({ ...base, desconto: "0" });
    expect(r.precoComDesconto!.equals(Ptab)).toBe(true);
    expect(r.volumeAdicional!.isZero()).toBe(true);
  });
  it.each(["1", "1.5", "-0.05"])("CT-14: desconto %s é recusado", (desconto) => {
    const r = simularDesconto({ ...base, desconto });
    expect(r.erros[0]?.codigo).toBe("DESCONTO_INVALIDO");
    expect(r.precoComDesconto).toBeNull();
  });
  it("desconto acima do limite do Vendedor é bloqueado", () => {
    const r = simularDesconto({ ...base, desconto: "0.10", limiteVendedor: "0.05" });
    expect(r.aprovadoParaVendedor).toBe(false);
  });
});

describe("Ponto de equilíbrio (CT-10)", () => {
  it("CT-10: DF = R$ 30.000,00 e MC% = 25% → R$ 120.000,00", () => {
    expect(moeda(pontoEquilibrio("30000", "0.25").faturamentoEquilibrio)).toBe("R$ 120.000,00");
  });
  it("MC% média ≤ 0 não tem ponto de equilíbrio", () => {
    const r = pontoEquilibrio("30000", "0");
    expect(r.faturamentoEquilibrio).toBeNull();
    expect(r.erros[0]?.codigo).toBe("MARGEM_MEDIA_NAO_POSITIVA");
  });
  it("média ponderada pela receita", () => {
    const m = margemMediaPonderada([
      { receita: "100", margemContribuicao: "30" },
      { receita: "300", margemContribuicao: "60" },
    ]);
    expect(formatarPercentual(m!)).toBe("22,50%");
  });
});

describe("Validações (CT-11, CT-12, CT-19)", () => {
  it("CT-11: margem desejada de 70% recusa o preço-alvo com explicação", () => {
    const r = calcularPrecos({ ...REF, margemDesejada: conf("0.70") });
    expect(r.precoAlvo).toBeNull();
    expect(r.erros[0]?.codigo).toBe("SOMA_EXCEDE_100");
    expect(r.erros[0]?.mensagem).toMatch(/margem desejada/);
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 117,65");
  });
  it.each([["0"], ["-10"]])("CT-12: custo %s é recusado", (custo) => {
    const r = calcularPrecos({ ...REF, custo: conf(custo) });
    expect(r.erros[0]?.codigo).toBe("CUSTO_INVALIDO");
    expect(r.precoEquilibrioContribuicao).toBeNull();
  });
  it("CT-12: custo vazio não vira zero e aparece como faltante", () => {
    const r = calcularPrecos({ ...REF, custo: dadoPendente() });
    expect(r.precoEquilibrioContribuicao).toBeNull();
    expect(r.faltantes).toContain("Custo de aquisição");
  });
  it("CT-19: faturamento previsto zero impede Peo e preço-alvo, mas mantém Pec", () => {
    const F = calcularPercentualFixo(conf("30000"), conf("0"));
    expect(F.valor).toBeNull();
    const r = calcularPrecos({ ...REF, despesasFixasRateadas: F });
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 117,65");
    expect(r.precoEquilibrioOperacional).toBeNull();
    expect(r.precoAlvo).toBeNull();
    expect(r.situacao).toBe("indicativo");
    expect(r.faltantes.join()).toMatch(/Faturamento previsto zero/);
  });
  it("variáveis ≥ 100% recusam todos os preços", () => {
    const r = calcularPrecos({ ...REF, tributos: conf("0.95") });
    expect(r.erros[0]?.codigo).toBe("VARIAVEIS_EXCEDEM_100");
    expect(r.precoEquilibrioContribuicao).toBeNull();
  });
  it("rateio normal: 15.000 ÷ 100.000 = 15%", () => {
    expect(formatarPercentual(calcularPercentualFixo(conf("15000"), conf("100000")).valor!)).toBe("15,00%");
  });
});

describe("Qualidade dos dados (CT-15, CT-16, CT-22)", () => {
  it("CT-15: tributo pendente gera preço indicativo e nada vira zero", () => {
    const r = calcularPrecos({ ...REF, tributos: dadoPendente() });
    expect(r.situacao).toBe("indicativo");
    expect(r.status).toBe("pendente");
    expect(r.faltantes).toContain("Tributos sobre a venda");
    expect(r.precoEquilibrioContribuicao).toBeNull();
  });
  it("CT-15: um componente de tributo pendente deixa a soma inteira pendente", () => {
    const soma = somarComponentes([conf("0.04"), dadoPendente()], "tributos");
    expect(soma.status).toBe("pendente");
    expect(soma.valor).toBeNull();
  });
  it("CT-16: tributo zero confirmado calcula normalmente", () => {
    const r = calcularPrecos({ ...REF, tributos: conf("0") });
    expect(r.situacao).toBe("definitivo");
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 105,26"); // 100 / 0,95
  });
  it("CT-22: custo confirmado e tributo fictício → preço fictício", () => {
    const r = calcularPrecos({ ...REF, tributos: { valor: "0.10", status: "ficticia" } });
    expect(r.status).toBe("ficticia");
  });
  it("ordem dos status: pendente < fictícia < estimada < confirmada", () => {
    expect(piorStatus(["confirmada", "estimada"])).toBe("estimada");
    expect(piorStatus(["estimada", "ficticia"])).toBe("ficticia");
    expect(piorStatus(["ficticia", "pendente", "confirmada"])).toBe("pendente");
  });
});

describe("Vigências (CT-17, CT-18)", () => {
  const tributo = [
    { vigenteDe: "2026-01-01", vigenteAte: "2026-12-31", aliquota: "0.10" },
    { vigenteDe: "2027-01-01", vigenteAte: null, aliquota: "0.12" },
  ];
  it("CT-17: 15/12/2026 usa 10% e 05/01/2027 usa 12%", () => {
    expect(selecionarVigente(tributo, "2026-12-15")?.aliquota).toBe("0.10");
    expect(selecionarVigente(tributo, "2027-01-05")?.aliquota).toBe("0.12");
    expect(selecionarVigente(tributo, "2025-06-01")).toBeNull();
  });
  it("CT-18: vigências sobrepostas são recusadas", () => {
    const problemas = verificarNovaVigencia(tributo, { vigenteDe: "2026-12-01", vigenteAte: "2027-02-28" });
    expect(problemas).toHaveLength(2);
    expect(verificarNovaVigencia(tributo.slice(0, 1), { vigenteDe: "2027-01-01", vigenteAte: null })).toEqual([]);
  });
  it("data inválida e fim antes do início são recusados", () => {
    expect(() => verificarNovaVigencia([], { vigenteDe: "2026-13-01", vigenteAte: null })).toThrow();
    expect(() => verificarNovaVigencia([], { vigenteDe: "2026-05-01", vigenteAte: "2026-04-01" })).toThrow();
  });
});

describe("Precisão e determinismo (CT-20, CT-21)", () => {
  it("CT-20: 0,125 arredonda para 0,13", () => {
    expect(arredondar("0.125", 2)).toBe("0.13");
    expect(arredondar("2.675", 2)).toBe("2.68"); // em ponto flutuante daria 2,67
  });
  it("CT-21: mesmas entradas geram resultados idênticos", () => {
    const a = calcularPrecos(REF);
    const b = calcularPrecos(REF);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it("sem erro de ponto flutuante: 0,1 + 0,2 = 0,3", () => {
    expect(dec("0.1").plus("0.2").equals("0.3")).toBe(true);
  });
  it("margem de contribuição sem arredondamento intermediário", () => {
    const mc = margemContribuicao(ref.precoAlvo!, dec("0.15"), dec("100"));
    expect(mc.toString().startsWith("41.6666666")).toBe(true);
  });
  it("formata moeda negativa e milhares", () => {
    expect(formatarMoeda("-1234.5")).toBe("R$ -1.234,50");
  });
});
