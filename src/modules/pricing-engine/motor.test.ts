import { describe, expect, it } from "vitest";
import {
  type Dado,
  Decimal,
  type EntradasBateriaUsada,
  type EntradasPreco,
  dataValida,
  lerDecimal,
  precoComercialMinimo,
  selecionarAdicional,
  selecionarBaseCusto,
  simularBateriaUsada,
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
const conf = (valor: string | null): Dado => ({ valor, status: "confirmada" });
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
    expect(ref.usoEmpresarial).toBe("liberado");
    expect(ref.validadeMatematica).toBe("valida");
    expect(ref.erros).toEqual([]);
    expect(ref.memoria.map((l) => l.formula)).toContain("Palvo = C / MD");
  });
});

describe("Descontos (CT-06 a CT-09, CT-13, CT-14)", () => {
  const Ptab = ref.precoAlvo!;
  const base = {
    precoTabela: conf(Ptab.toString()),
    custo: conf("100"),
    percentualVariavel: conf("0.15"),
    limiteVendedor: "0.50" as string | null,
  };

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
      percentualVariavel: conf("0.18"), // 10% + 3% + 5%
      percentualVariavelTabela: conf("0.15"),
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
    // Preço de tabela comercial (em centavos), como será cadastrado.
    const r = simularDesconto({ ...base, precoTabela: conf("166.67"), desconto: "0" });
    expect(r.precoComDesconto!.toString()).toBe("166.67");
    expect(moeda(r.precoCobrado)).toBe("R$ 166,67");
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
    expect(r.faltantes).toContain("Custo");
  });
  it("CT-19: faturamento previsto zero impede Peo e preço-alvo, mas mantém Pec", () => {
    const { percentual: F, erros } = calcularPercentualFixo(conf("30000"), conf("0"));
    expect(F.valor).toBeNull();
    expect(erros).toEqual([]);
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
    expect(formatarPercentual(calcularPercentualFixo(conf("15000"), conf("100000")).percentual.valor!)).toBe("15,00%");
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
  it("CT-22: custo confirmado e tributo fictício → preço fictício e só para simulação (AUD-05)", () => {
    const r = calcularPrecos({ ...REF, tributos: { valor: "0.10", status: "ficticia" } });
    expect(r.status).toBe("ficticia");
    expect(r.validadeMatematica).toBe("valida");
    expect(r.usoEmpresarial).toBe("somente_simulacao");
    expect(r.situacao).toBe("provisorio");
    expect(r.rotulo).toMatch(/não como preço da empresa/);
    expect(moeda(r.precoAlvo)).toBe("R$ 166,67");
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

describe("AUD-04: validações nas fronteiras", () => {
  it.each(["NaN", "Infinity", "-Infinity", "", " 10", "1e3", "1,5", "10.", ".5", "abc"])(
    "recusa o valor %j como custo",
    (valor) => {
      const r = calcularPrecos({ ...REF, custo: conf(valor) });
      expect(r.erros[0]?.codigo).toBe("VALOR_INVALIDO");
      expect(r.precoEquilibrioContribuicao).toBeNull();
      expect(r.validadeMatematica).toBe("invalida");
    },
  );
  it("recusa number em vez de texto decimal, mesmo burlando o tipo", () => {
    const r = calcularPrecos({ ...REF, custo: { valor: 100 as unknown as string, status: "confirmada" } });
    expect(r.erros[0]?.codigo).toBe("VALOR_INVALIDO");
  });
  it("lerDecimal aceita texto decimal e Decimal finito", () => {
    expect(lerDecimal("0.10").ok).toBe(true);
    expect(lerDecimal(dec("2")).ok).toBe(true);
    expect(lerDecimal(new Decimal(Infinity)).ok).toBe(false);
    expect(lerDecimal(Number.NaN).ok).toBe(false);
  });
  it.each([["-0.01"], ["1"], ["1.5"]])("recusa percentual de tributo %s", (t) => {
    expect(calcularPrecos({ ...REF, tributos: conf(t) }).erros[0]?.codigo).toBe("PERCENTUAL_INVALIDO");
  });
  it("Var + F ≥ 100% recusa Peo e preço-alvo", () => {
    const r = calcularPrecos({ ...REF, despesasFixasRateadas: conf("0.85") });
    expect(r.erros[0]?.codigo).toBe("SOMA_EXCEDE_100");
    expect(r.precoEquilibrioOperacional).toBeNull();
    expect(r.precoAlvo).toBeNull();
  });
  it("despesas fixas negativas são erro no rateio e no ponto de equilíbrio", () => {
    expect(calcularPercentualFixo(conf("-1"), conf("1000")).erros[0]?.codigo).toBe("DESPESA_NEGATIVA");
    expect(pontoEquilibrio("-1", "0.25").erros[0]?.codigo).toBe("DESPESA_NEGATIVA");
  });
  it("rateio acima de 100% é recusado", () => {
    expect(calcularPercentualFixo(conf("2000"), conf("1000")).erros[0]?.codigo).toBe("SOMA_EXCEDE_100");
  });
  it("valor inválido no rateio é erro, não dado ausente", () => {
    expect(calcularPercentualFixo(conf("NaN"), conf("1000")).erros[0]?.codigo).toBe("VALOR_INVALIDO");
  });
  it("margem média acima de 100% é recusada no ponto de equilíbrio", () => {
    expect(pontoEquilibrio("1000", "1.5").faturamentoEquilibrio).toBeNull();
  });
  it("média ponderada ignora entradas inválidas por completo", () => {
    expect(margemMediaPonderada([{ receita: "NaN", margemContribuicao: "1" }])).toBeNull();
    expect(margemMediaPonderada([])).toBeNull();
  });
  it.each(["2026-02-30", "2026-13-01", "2026-00-10", "2025-02-29", "26-01-01"])(
    "recusa a data inexistente %s",
    (data) => {
      expect(dataValida(data)).toBe(false);
      expect(() => selecionarVigente([], data)).toThrow();
    },
  );
  it("aceita 29/02 em ano bissexto", () => {
    expect(dataValida("2028-02-29")).toBe(true);
  });
  it("componente de tributo inválido ou negativo deixa a soma pendente", () => {
    expect(somarComponentes([conf("0.04"), conf("NaN")], "tributos").valor).toBeNull();
    expect(somarComponentes([conf("0.04"), conf("-0.01")], "tributos").valor).toBeNull();
  });
});

describe("AUD-04: limite do Vendedor", () => {
  const base = { precoTabela: conf("166.67"), custo: conf("100"), percentualVariavel: conf("0.15"), desconto: "0.05" };
  it("sem limite configurado, o Vendedor não aplica desconto sozinho", () => {
    const r = simularDesconto({ ...base, limiteVendedor: null });
    expect(r.aprovadoParaVendedor).toBe(false);
    expect(r.motivosBloqueio.join()).toMatch(/não configurado/);
  });
  it("sem limite configurado, desconto zero continua permitido", () => {
    expect(simularDesconto({ ...base, desconto: "0", limiteVendedor: null }).aprovadoParaVendedor).toBe(true);
  });
  it("dentro do limite e acima do equilíbrio, o Vendedor aplica", () => {
    expect(simularDesconto({ ...base, limiteVendedor: "0.05" }).aprovadoParaVendedor).toBe(true);
  });
  it("limite inválido é recusado", () => {
    expect(simularDesconto({ ...base, limiteVendedor: "2" }).erros[0]?.codigo).toBe("PERCENTUAL_INVALIDO");
  });
});

describe("AUD-04: arredondamento de exibição × preço comercial", () => {
  it("preço mínimo praticável arredonda para cima, mesmo quando a exibição arredondaria para baixo", () => {
    // 99,996 / 0,85 = 117,6423...: a exibição mostra 117,64, mas cobrar 117,64 ficaria abaixo do equilíbrio.
    const r = calcularPrecos({ ...REF, custo: conf("99.996") });
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 117,64");
    expect(r.precoMinimoPraticavel!.toString()).toBe("117.65");
    expect(r.precoMinimoPraticavel!.gte(r.precoEquilibrioContribuicao!)).toBe(true);
  });
  it("preço-alvo comercial nunca fica abaixo do preço-alvo exato", () => {
    expect(ref.precoAlvoComercial!.toString()).toBe("166.67");
    expect(ref.precoAlvoComercial!.gte(ref.precoAlvo!)).toBe(true);
  });
  it("valor já exato em centavos não muda", () => {
    expect(precoComercialMinimo(dec("150.00")).toString()).toBe("150");
  });
  it("o desconto usa o preço efetivamente cobrado em centavos", () => {
    const r = simularDesconto({
      precoTabela: conf("117.65"),
      desconto: "0.0001",
      custo: conf("100"),
      percentualVariavel: conf("0.15"),
      limiteVendedor: "0.10",
    });
    // 117,65 × 0,9999 = 117,638235: cobra-se 117,64, abaixo do equilíbrio 117,647...
    expect(r.precoCobrado!.toString()).toBe("117.64");
    expect(r.abaixoDoEquilibrio).toBe(true);
  });
});

describe("AUD-05: validade matemática × confiabilidade empresarial", () => {
  const todos = (status: "estimada" | "ficticia"): EntradasPreco =>
    Object.fromEntries(Object.entries(REF).map(([k, d]) => [k, { ...d, status }])) as unknown as EntradasPreco;
  it("tudo fictício: conta válida, mas não é preço da empresa", () => {
    const r = calcularPrecos(todos("ficticia"));
    expect(r.validadeMatematica).toBe("valida");
    expect(r.usoEmpresarial).toBe("somente_simulacao");
    expect(r.situacao).not.toBe("definitivo");
  });
  it("tudo estimado: também não é definitivo", () => {
    const r = calcularPrecos(todos("estimada"));
    expect(r.status).toBe("estimada");
    expect(r.usoEmpresarial).toBe("somente_simulacao");
  });
  it("um único dado estimado já impede o preço definitivo", () => {
    const r = calcularPrecos({ ...REF, margemDesejada: { valor: "0.10", status: "estimada" } });
    expect(r.situacao).toBe("provisorio");
  });
  it("dado faltando bloqueia o uso empresarial", () => {
    const r = calcularPrecos({ ...REF, margemDesejada: undefined });
    expect(r.usoEmpresarial).toBe("bloqueado");
    expect(r.faltantes).toContain("Margem desejada");
  });
});

describe("Base de custo selecionável", () => {
  it("usa a base escolhida e nunca troca por outra em silêncio", () => {
    const custos = { aquisicao: conf("100"), reposicao: { valor: "110", status: "estimada" as const } };
    expect(selecionarBaseCusto("reposicao", custos).valor).toBe("110");
    expect(selecionarBaseCusto("aquisicao", custos).valor).toBe("100");
    expect(selecionarBaseCusto("reposicao", { aquisicao: conf("100") }).status).toBe("pendente");
  });
});

describe("AUD-06: bateria usada (dados fictícios)", () => {
  const fict = (valor: string): Dado => ({ valor, status: "ficticia" });
  const base: EntradasBateriaUsada = {
    precoTabela: fict("166.67"),
    desconto: "0",
    custo: fict("100"),
    percentualVariavel: fict("0.15"),
    adicionalSemDevolucao: fict("30.00"),
    percentualVariavelAdicional: fict("0.15"),
    beneficioLiquidoBateriaUsada: fict("8.00"),
    custoJaAbateBateriaUsada: false,
  };

  it("com e sem devolução, sem desconto", () => {
    const r = simularBateriaUsada(base);
    expect(r.erros).toEqual([]);
    expect(moeda(r.comDevolucao!.receita)).toBe("R$ 166,67");
    expect(moeda(r.comDevolucao!.margemContribuicao)).toBe("R$ 49,67"); // 141,6695 − 100 + 8
    expect(moeda(r.semDevolucao!.receita)).toBe("R$ 196,67");
    expect(moeda(r.semDevolucao!.margemContribuicao)).toBe("R$ 67,17"); // 141,6695 − 100 + 25,50
    expect(moeda(r.diferencaMargem)).toBe("R$ 17,50");
    expect(r.adicionalCompensaBeneficio).toBe(true);
    expect(r.status).toBe("ficticia");
  });
  it("desconto incide só na bateria nova; o adicional não é reduzido (regra H-02)", () => {
    const r = simularBateriaUsada({ ...base, desconto: "0.10" });
    expect(moeda(r.precoBateriaNovaCobrado)).toBe("R$ 150,00");
    expect(moeda(r.semDevolucao!.receita)).toBe("R$ 180,00");
    expect(moeda(r.comDevolucao!.margemContribuicao)).toBe("R$ 35,50");
    expect(moeda(r.semDevolucao!.margemContribuicao)).toBe("R$ 53,00");
    expect(r.hipoteses).toEqual([]);
    expect(r.regrasAplicadas[0]).toMatch(/H-02/);
  });
  it("considera as despesas que incidem sobre o adicional", () => {
    const semDespesa = simularBateriaUsada({ ...base, percentualVariavelAdicional: fict("0") });
    expect(moeda(semDespesa.semDevolucao!.margemContribuicao)).toBe("R$ 71,67");
  });
  it("adicional baixo não compensa o benefício e informa o mínimo", () => {
    const r = simularBateriaUsada({ ...base, adicionalSemDevolucao: fict("5.00") });
    expect(r.adicionalCompensaBeneficio).toBe(false);
    expect(r.diferencaMargem!.isNegative()).toBe(true);
    expect(moeda(r.adicionalMinimoParaCompensar)).toBe("R$ 9,42"); // 8 / 0,85 = 9,4117 → para cima
  });
  it("recusa custo que já desconta a bateria usada (sem duplicar o benefício)", () => {
    const r = simularBateriaUsada({ ...base, custoJaAbateBateriaUsada: true });
    expect(r.erros[0]?.codigo).toBe("BENEFICIO_DUPLICADO");
    expect(r.comDevolucao).toBeNull();
  });
  it("adicional pendente não vira zero", () => {
    const r = simularBateriaUsada({ ...base, adicionalSemDevolucao: dadoPendente() });
    expect(r.faltantes).toContain("Adicional sem devolução");
    expect(r.semDevolucao).toBeNull();
  });
  it("adicional negativo é recusado", () => {
    expect(simularBateriaUsada({ ...base, adicionalSemDevolucao: fict("-1") }).erros[0]?.codigo).toBe("VALOR_INVALIDO");
  });
  it("adicional por categoria respeita a vigência", () => {
    const tabela = [
      { categoria: "60Ah", vigenteDe: "2026-01-01", vigenteAte: null, adicional: fict("30.00") },
      { categoria: "100Ah", vigenteDe: "2026-01-01", vigenteAte: "2026-12-31", adicional: fict("45.00") },
    ];
    expect(selecionarAdicional(tabela, "60Ah", "2026-12-12").valor).toBe("30.00");
    expect(selecionarAdicional(tabela, "100Ah", "2026-12-12").valor).toBe("45.00");
    expect(selecionarAdicional(tabela, "100Ah", "2027-01-05").status).toBe("pendente");
    expect(selecionarAdicional(tabela, "150Ah", "2026-12-12").status).toBe("pendente");
  });
});

describe("REV-01: rateio pelo faturamento previsto é estimativa", () => {
  const est = (valor: string): Dado => ({ valor, status: "estimada" });
  const fict = (valor: string): Dado => ({ valor, status: "ficticia" });
  it("despesas e faturamento confirmados não promovem o rateio a confirmado", () => {
    const { percentual } = calcularPercentualFixo(conf("15000"), conf("100000"));
    expect(percentual.status).toBe("estimada");
    expect(percentual.motivo).toMatch(/estimativa/);
  });
  it("dado fictício continua fictício", () => {
    expect(calcularPercentualFixo(fict("15000"), conf("100000")).percentual.status).toBe("ficticia");
    expect(calcularPercentualFixo(conf("15000"), fict("100000")).percentual.status).toBe("ficticia");
  });
  it("dado estimado continua estimado", () => {
    expect(calcularPercentualFixo(est("15000"), conf("100000")).percentual.status).toBe("estimada");
  });
  it("dado pendente continua pendente e sem valor", () => {
    const { percentual } = calcularPercentualFixo(dadoPendente(), conf("100000"));
    expect(percentual.status).toBe("pendente");
    expect(percentual.valor).toBeNull();
  });
  it("preço-alvo com rateio calculado nunca é definitivo, mas o equilíbrio da contribuição pode ser", () => {
    const { percentual: F } = calcularPercentualFixo(conf("15000"), conf("100000"));
    const r = calcularPrecos({ ...REF, despesasFixasRateadas: F });
    expect(r.indicadores.contribuicao.situacao).toBe("definitivo");
    expect(r.indicadores.operacional.situacao).toBe("provisorio");
    expect(r.indicadores.alvo.situacao).toBe("provisorio");
    expect(r.situacao).toBe("provisorio");
    expect(moeda(r.precoAlvo)).toBe("R$ 166,67");
  });
});

describe("REV-02: propagação da qualidade dos dados", () => {
  it("F ausente bloqueia só Peo e preço-alvo; Pec continua liberado", () => {
    const r = calcularPrecos({ ...REF, despesasFixasRateadas: undefined });
    expect(r.indicadores.contribuicao.calculado).toBe(true);
    expect(r.indicadores.contribuicao.usoEmpresarial).toBe("liberado");
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 117,65");
    expect(r.indicadores.operacional.usoEmpresarial).toBe("bloqueado");
    expect(r.indicadores.alvo.usoEmpresarial).toBe("bloqueado");
    expect(r.precoEquilibrioOperacional).toBeNull();
  });
  it("L ausente bloqueia só o preço-alvo; Peo continua", () => {
    const r = calcularPrecos({ ...REF, margemDesejada: undefined });
    expect(moeda(r.precoEquilibrioOperacional)).toBe("R$ 142,86");
    expect(r.indicadores.operacional.situacao).toBe("definitivo");
    expect(r.indicadores.alvo.situacao).toBe("indicativo");
    expect(r.indicadores.alvo.faltantes).toEqual(["Margem desejada"]);
  });
  it("pior status é o mesmo para campo omitido e campo pendente", () => {
    const omitido = calcularPrecos({ ...REF, margemDesejada: undefined });
    const pendente = calcularPrecos({ ...REF, margemDesejada: dadoPendente() });
    expect(omitido.status).toBe("pendente");
    expect(pendente.status).toBe("pendente");
    expect(omitido.indicadores.alvo).toEqual(pendente.indicadores.alvo);
  });
  it("F inválido não impede o cálculo de Pec", () => {
    const r = calcularPrecos({ ...REF, despesasFixasRateadas: conf("1.5") });
    expect(r.erros[0]?.codigo).toBe("PERCENTUAL_INVALIDO");
    expect(r.validadeMatematica).toBe("invalida");
    expect(r.indicadores.contribuicao.validadeMatematica).toBe("valida");
    expect(moeda(r.precoEquilibrioContribuicao)).toBe("R$ 117,65");
    expect(r.indicadores.operacional.validadeMatematica).toBe("invalida");
  });
  it("erro em dado base invalida todos os indicadores", () => {
    const r = calcularPrecos({ ...REF, custo: conf("0") });
    expect(r.indicadores.contribuicao.calculado).toBe(false);
    expect(r.indicadores.alvo.calculado).toBe(false);
  });
  it("desconto com custo fictício não é resultado definitivo", () => {
    const r = simularDesconto({
      precoTabela: conf("166.67"),
      custo: { valor: "100", status: "ficticia" },
      percentualVariavel: conf("0.15"),
      desconto: "0.10",
      limiteVendedor: "0.50",
    });
    expect(r.qualidade.status).toBe("ficticia");
    expect(r.qualidade.usoEmpresarial).toBe("somente_simulacao");
    expect(r.indicadores.venda.situacao).toBe("provisorio");
  });
  it("desconto com Var de tabela pendente calcula a venda e bloqueia só a comparação", () => {
    const r = simularDesconto({
      precoTabela: conf("166.67"),
      custo: conf("100"),
      percentualVariavel: conf("0.18"),
      percentualVariavelTabela: dadoPendente(),
      desconto: "0.10",
      limiteVendedor: "0.50",
    });
    expect(moeda(r.margemContribuicao)).toBe("R$ 23,00");
    expect(r.indicadores.venda.situacao).toBe("definitivo");
    expect(r.perdaMargem).toBeNull();
    expect(r.indicadores.comparacaoTabela.situacao).toBe("indicativo");
  });
  it("desconto com custo pendente não calcula e não aprova o Vendedor", () => {
    const r = simularDesconto({
      precoTabela: conf("166.67"),
      custo: dadoPendente(),
      percentualVariavel: conf("0.15"),
      desconto: "0",
      limiteVendedor: "0.50",
    });
    expect(r.precoCobrado).toBeNull();
    expect(r.aprovadoParaVendedor).toBe(false);
    expect(r.qualidade.faltantes).toContain("Custo");
  });
  const fictB = (valor: string): Dado => ({ valor, status: "ficticia" });
  const baseB: EntradasBateriaUsada = {
    precoTabela: conf("166.67"),
    desconto: "0",
    custo: conf("100"),
    percentualVariavel: conf("0.15"),
    adicionalSemDevolucao: fictB("30.00"),
    percentualVariavelAdicional: fictB("0.15"),
    beneficioLiquidoBateriaUsada: fictB("8.00"),
    custoJaAbateBateriaUsada: false,
  };
  it("bateria usada: custo fictício entra no status (antes só os dados da usada contavam)", () => {
    const r = simularBateriaUsada({ ...baseB, custo: fictB("100"), adicionalSemDevolucao: conf("30.00"), percentualVariavelAdicional: conf("0.15"), beneficioLiquidoBateriaUsada: conf("8.00") });
    expect(r.status).toBe("ficticia");
    expect(r.situacao).toBe("provisorio");
  });
  it("bateria usada: adicional ausente bloqueia só o cenário sem devolução", () => {
    const r = simularBateriaUsada({ ...baseB, adicionalSemDevolucao: dadoPendente() });
    expect(moeda(r.comDevolucao!.margemContribuicao)).toBe("R$ 49,67");
    expect(r.semDevolucao).toBeNull();
    expect(r.diferencaMargem).toBeNull();
    expect(moeda(r.adicionalMinimoParaCompensar)).toBe("R$ 9,42");
    expect(r.indicadores.comDevolucao.calculado).toBe(true);
    expect(r.indicadores.semDevolucao.situacao).toBe("indicativo");
    expect(r.situacao).toBe("indicativo");
  });
  it("bateria usada: dados fictícios nunca geram resultado definitivo", () => {
    const r = simularBateriaUsada(baseB);
    expect(r.indicadores.comDevolucao.situacao).toBe("provisorio");
    expect(r.usoEmpresarial).toBe("somente_simulacao");
  });
});

describe("REV-03: arredondamento e divisão por zero", () => {
  const baseD = {
    precoTabela: conf("10.00"),
    custo: conf("5"),
    percentualVariavel: conf("0.15"),
    limiteVendedor: "0.50" as string | null,
  };
  it("desconto extremo que arredonda o preço para R$ 0,00 é recusado sem divisão por zero", () => {
    const r = simularDesconto({ ...baseD, desconto: "0.9996" }); // 10 × 0,0004 = 0,004 → R$ 0,00
    expect(r.erros.map((e) => e.codigo)).toContain("PRECO_COBRADO_INVALIDO");
    expect(r.precoCobrado).toBeNull();
    expect(r.margemContribuicaoPercentual).toBeNull();
    expect(r.aprovadoParaVendedor).toBe(false);
  });
  it("desconto alto que ainda deixa centavos é calculado com valores finitos", () => {
    const r = simularDesconto({ ...baseD, desconto: "0.999" }); // 0,01
    expect(r.precoCobrado!.toString()).toBe("0.01");
    expect(r.margemContribuicaoPercentual!.isFinite()).toBe(true);
    expect(r.impossivelCompensar).toBe(true);
    expect(r.volumeAdicional).toBeNull();
  });
  it("limite do Vendedor é conferido sobre o preço efetivamente cobrado", () => {
    // Item 13: 99,99 × 0,90 = 89,991 → mínimo autorizado 90,00 (arredondado para cima).
    // Cobrar 89,99 daria desconto efetivo de 10,0010%, acima do limite: bloqueado.
    const noLimite = simularDesconto({ ...baseD, precoTabela: conf("99.99"), custo: conf("50"), desconto: "0.10", limiteVendedor: "0.10" });
    expect(noLimite.precoCobrado!.toString()).toBe("89.99");
    expect(noLimite.precoMinimoVendedor!.toFixed(2)).toBe("90.00");
    expect(noLimite.aprovadoParaVendedor).toBe(false);
    // 9,99% cobra 90,00: dentro do limite.
    const dentro = simularDesconto({ ...baseD, precoTabela: conf("99.99"), custo: conf("50"), desconto: "0.0999", limiteVendedor: "0.10" });
    expect(dentro.precoCobrado!.toFixed(2)).toBe("90.00");
    expect(dentro.aprovadoParaVendedor).toBe(true);
    expect(dentro.descontoEfetivo!.lte("0.10")).toBe(true);
    // 10,05% cobra 89,94: bloqueado.
    const acima = simularDesconto({ ...baseD, precoTabela: conf("99.99"), custo: conf("50"), desconto: "0.1005", limiteVendedor: "0.10" });
    expect(acima.aprovadoParaVendedor).toBe(false);
    expect(acima.descontoEfetivo!.gt("0.10")).toBe(true);
  });
  it("item 13: limite absoluto arredonda o preço mínimo para cima (10,06 com 10% → 9,06)", () => {
    const base = { ...baseD, precoTabela: conf("10.06"), custo: conf("5"), limiteVendedor: "0.10" };
    const r = simularDesconto({ ...base, desconto: "0.10" });
    expect(r.precoMinimoVendedor!.toFixed(2)).toBe("9.06");
    // 10% cobraria 9,05 (desconto efetivo 10,04%): passa do limite.
    expect(r.precoCobrado!.toFixed(2)).toBe("9.05");
    expect(r.aprovadoParaVendedor).toBe(false);
    expect(r.motivosBloqueio).toContain("Desconto acima do limite do Vendedor.");
    // Cobrar 9,06 (desconto ≈ 9,94%) é permitido, e o desconto efetivo fica dentro do limite.
    const ok = simularDesconto({ ...base, desconto: "0.0994" });
    expect(ok.precoCobrado!.toFixed(2)).toBe("9.06");
    expect(ok.aprovadoParaVendedor).toBe(true);
    expect(ok.descontoEfetivo!.lte("0.10")).toBe(true);
    // Sem limite configurado, não há preço mínimo.
    expect(simularDesconto({ ...base, limiteVendedor: null, desconto: "0.05" }).precoMinimoVendedor).toBeNull();
  });
  it("bateria usada: desconto que zera a bateria nova é recusado; o adicional mínimo continua", () => {
    const r = simularBateriaUsada({
      precoTabela: conf("10.00"),
      desconto: "0.9996",
      custo: conf("5"),
      percentualVariavel: conf("0.15"),
      adicionalSemDevolucao: conf("30.00"),
      percentualVariavelAdicional: conf("0.15"),
      beneficioLiquidoBateriaUsada: conf("8.00"),
      custoJaAbateBateriaUsada: false,
    });
    expect(r.erros.map((e) => e.codigo)).toContain("PRECO_COBRADO_INVALIDO");
    expect(r.comDevolucao).toBeNull();
    expect(r.semDevolucao).toBeNull();
    expect(moeda(r.adicionalMinimoParaCompensar)).toBe("R$ 9,42");
  });
  it("bateria usada: adicional zero com preço válido não divide por zero", () => {
    const r = simularBateriaUsada({
      precoTabela: conf("166.67"),
      desconto: "0",
      custo: conf("100"),
      percentualVariavel: conf("0.15"),
      adicionalSemDevolucao: conf("0"),
      percentualVariavelAdicional: conf("0"),
      beneficioLiquidoBateriaUsada: conf("0"),
      custoJaAbateBateriaUsada: false,
    });
    expect(r.semDevolucao!.margemContribuicaoPercentual.isFinite()).toBe(true);
    expect(r.adicionalMinimoParaCompensar!.isZero()).toBe(true);
  });
  it("nenhum indicador numérico do motor sai como NaN ou Infinity nos casos extremos", () => {
    const casos = [
      simularDesconto({ ...baseD, desconto: "0.9996" }),
      simularDesconto({ ...baseD, desconto: "0.999" }),
      simularDesconto({ ...baseD, percentualVariavel: conf("0.9999"), desconto: "0" }),
    ];
    for (const r of casos) {
      for (const v of Object.values(r)) {
        if (v instanceof Decimal) expect(v.isFinite()).toBe(true);
      }
    }
  });
});
