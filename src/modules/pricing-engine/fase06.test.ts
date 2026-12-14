import { describe, expect, it } from "vitest";
import {
  type Dado,
  type EntradasPreco,
  Decimal,
  analisarPreco,
  compararCondicoes,
  descontoEquivalente,
  percentualVariavelDe,
  simularBateriaUsada,
  simularDesconto,
  simularVendaVendedor,
} from "./index";

/**
 * Fase 06: valores esperados calculados à mão (AGENTS.md), com os dados
 * fictícios da VOL-60: Ptab 500; aquisição 350; reposição 365; T 10%;
 * V 2% + 1%; G crédito à vista 2,5% (Var 15,5%); F 30.000 / 200.000 = 15%;
 * L 10%; P60: adicional 70, benefício 70, despesas sobre o adicional 15%.
 */
const f = (valor: string, status: Dado["status"] = "ficticia"): Dado => ({ valor, status });
const pend = (motivo: string): Dado => ({ valor: null, status: "pendente", motivo });

const VOL60: EntradasPreco & { precoTabela: Dado } = {
  precoTabela: f("500"),
  custo: f("350"),
  tributos: f("0.10"),
  despesasVariaveis: f("0.03"),
  condicaoPagamento: f("0.025"),
  despesasFixasRateadas: f("0.15", "estimada"),
  margemDesejada: f("0.10"),
};
const VAR = f("0.155");

function semNaNNemInfinito(obj: unknown, caminho = "r"): void {
  if (obj instanceof Decimal) {
    expect(obj.isFinite(), caminho).toBe(true);
    return;
  }
  if (typeof obj === "number") expect(Number.isFinite(obj), caminho).toBe(true);
  if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) semNaNNemInfinito(v, `${caminho}.${k}`);
}

describe("Fase 06: precificação no preço de tabela (cenários 1 a 5)", () => {
  it("VOL-60 com custo de aquisição: indicadores no preço de tabela e no preço-alvo", () => {
    const a = analisarPreco(VOL60);
    // MC = 500 × 0,845 − 350 = 72,50; MC% = 14,5%; MO = 72,50 − 0,15 × 500 = −2,50
    expect(a.tabela.margemContribuicao!.toFixed(2)).toBe("72.50");
    expect(a.tabela.margemContribuicaoPercentual!.toFixed(4)).toBe("0.1450");
    expect(a.tabela.resultadoOperacional!.toFixed(2)).toBe("-2.50");
    expect(a.tabela.margemOperacional!.toFixed(3)).toBe("-0.005");
    // Acréscimo = 500 / 350 − 1 = 0,428571...
    expect(a.tabela.acrescimoSobreCusto!.toFixed(6)).toBe("0.428571");
    // Pec = 350 / 0,845 = 414,20; Peo = 350 / 0,695 = 503,60; Palvo = 350 / 0,595 = 588,2353 → 588,24
    expect(a.precos.precoEquilibrioContribuicao!.toFixed(2)).toBe("414.20");
    expect(a.precos.precoEquilibrioOperacional!.toFixed(2)).toBe("503.60");
    expect(a.precos.precoAlvoComercial!.toFixed(2)).toBe("588.24");
    expect(a.precos.markupMultiplicador!.toFixed(4)).toBe("1.6807");
    // Δ = 500 − 588,24 = −88,24; Δ% = −88,24 / 588,24 = −15,0007%
    expect(a.diferencaAbsoluta!.toFixed(2)).toBe("-88.24");
    expect(a.diferencaPercentual!.toFixed(6)).toBe("-0.150007");
    expect(a.classificacao).toBe("contribuicao_insuficiente");
    // No preço-alvo comercial: MC = 588,24 × 0,845 − 350 = 147,0628
    expect(a.alvo.margemContribuicao!.toFixed(4)).toBe("147.0628");
    expect(a.indicadores.comparacaoMeta.usoEmpresarial).toBe("somente_simulacao");
    expect(a.memoria.map((m) => m.formula)).toContain("MO = MC − F × Ptab");
  });

  it("base de reposição muda custo e preço-alvo", () => {
    const a = analisarPreco({ ...VOL60, custo: f("365") });
    // MC = 422,50 − 365 = 57,50; Palvo = 365 / 0,595 = 613,4454 → 613,45
    expect(a.tabela.margemContribuicao!.toFixed(2)).toBe("57.50");
    expect(a.precos.precoAlvoComercial!.toFixed(2)).toBe("613.45");
  });

  it("classifica atinge a meta, abaixo da meta e contribuição negativa", () => {
    expect(analisarPreco({ ...VOL60, precoTabela: f("588.24") }).classificacao).toBe("atinge_meta");
    expect(analisarPreco({ ...VOL60, precoTabela: f("588.23") }).classificacao).toBe("abaixo_meta");
    // 414,20 × 0,845 − 350 = −0,001 → contribuição negativa
    expect(analisarPreco({ ...VOL60, precoTabela: f("414.20") }).classificacao).toBe("contribuicao_negativa");
    expect(analisarPreco({ ...VOL60, precoTabela: f("520") }).classificacao).toBe("abaixo_meta");
  });

  it("cenário 24: F ausente bloqueia só o operacional e a meta; MC continua válida", () => {
    const a = analisarPreco({ ...VOL60, despesasFixasRateadas: pend("Faturamento previsto não cadastrado") });
    expect(a.tabela.margemContribuicao!.toFixed(2)).toBe("72.50");
    expect(a.tabela.resultadoOperacional).toBeNull();
    expect(a.indicadores.tabelaContribuicao.calculado).toBe(true);
    expect(a.indicadores.tabelaOperacional.calculado).toBe(false);
    expect(a.indicadores.comparacaoMeta.faltantes.join()).toContain("Despesas fixas rateadas");
    expect(a.classificacao).toBe("dados_insuficientes");
  });

  it("cenário 17 (TEN-100): custo e preço pendentes, nada vira zero", () => {
    const a = analisarPreco({ ...VOL60, custo: pend("Custo de aquisição sem registro vigente"), precoTabela: pend("Preço de tabela sem vigência na data") });
    expect(a.classificacao).toBe("dados_insuficientes");
    expect(a.tabela.margemContribuicao).toBeNull();
    expect(a.precos.precoAlvo).toBeNull();
    expect(a.indicadores.tabelaContribuicao.situacao).toBe("indicativo");
    expect(a.indicadores.tabelaContribuicao.faltantes.join()).toMatch(/Preço de tabela.*Custo|Custo.*Preço de tabela/);
    // Var continua conhecido, mesmo sem custo.
    expect(percentualVariavelDe(VOL60).valor).toBe("0.155");
    semNaNNemInfinito(a);
  });
});

describe("Realinhamento: reajuste necessário e sinal da contribuição", () => {
  it("reajuste necessário = (588,24 − 500) / 500 = 17,648%, diferente da diferença sobre o alvo", () => {
    const a = analisarPreco(VOL60);
    expect(a.reajusteNecessario!.toString()).toBe("0.17648");
    expect(a.reajusteNecessario!.times(100).toFixed(2)).toBe("17.65");
    expect(a.diferencaPercentual!.toFixed(6)).toBe("-0.150007");
    expect(a.memoria.map((m) => m.formula)).toContain("Reajuste = (Palvo comercial − Ptab) / Ptab");
  });

  it("reajuste negativo quando o preço atual passa do alvo; nulo sem dados", () => {
    // (588,24 − 600) / 600 = −0,0196
    expect(analisarPreco({ ...VOL60, precoTabela: f("600") }).reajusteNecessario!.toFixed(4)).toBe("-0.0196");
    expect(analisarPreco({ ...VOL60, margemDesejada: pend("sem política") }).reajusteNecessario).toBeNull();
    expect(analisarPreco({ ...VOL60, precoTabela: pend("sem preço") }).reajusteNecessario).toBeNull();
    const zero = analisarPreco({ ...VOL60, precoTabela: f("0") });
    expect(zero.reajusteNecessario).toBeNull();
    semNaNNemInfinito(zero);
  });

  it("contribuição negativa, nula e positiva", () => {
    // C = 84,50; Var = 15,5%; P = 100 → MC = 84,50 − 84,50 = 0
    const base = { ...VOL60, custo: f("84.5") };
    const nula = analisarPreco({ ...base, precoTabela: f("100") });
    expect(nula.tabela.margemContribuicao!.isZero()).toBe(true);
    expect(nula.sinalContribuicao).toBe("nula");
    expect(nula.classificacao).toBe("contribuicao_nula");
    const neg = analisarPreco({ ...base, precoTabela: f("99.99") });
    expect(neg.sinalContribuicao).toBe("negativa");
    expect(neg.classificacao).toBe("contribuicao_negativa");
    expect(analisarPreco(VOL60).sinalContribuicao).toBe("positiva");
    expect(analisarPreco({ ...VOL60, precoTabela: pend("x") }).sinalContribuicao).toBeNull();
  });
});

describe("Fase 06: simulador de descontos (cenários 6 a 9, 18 a 23)", () => {
  const base = { precoTabela: f("500"), custo: f("350"), percentualVariavel: VAR, limiteVendedor: "0.05", despesasFixasRateadas: f("0.15", "estimada") };

  it("0%, 7% e 10%: preço cobrado, redução da contribuição e volume adicional", () => {
    const d0 = simularDesconto({ ...base, desconto: "0" });
    expect(d0.precoCobrado!.toFixed(2)).toBe("500.00");
    expect(d0.reducaoMargem!.toFixed(2)).toBe("0.00");
    expect(d0.volumeAdicional!.toFixed(2)).toBe("0.00");

    const d7 = simularDesconto({ ...base, desconto: "0.07" });
    // 465 × 0,845 − 350 = 42,925; redução 29,575; perda 29,575 / 72,5 = 40,79%; volume 72,5 / 42,925 − 1 = 68,90%
    expect(d7.precoCobrado!.toFixed(2)).toBe("465.00");
    expect(d7.margemContribuicao!.toFixed(3)).toBe("42.925");
    // Despesas variáveis = 465 × 0,155 = 72,075
    expect(d7.despesasVariaveis!.toFixed(3)).toBe("72.075");
    expect(d7.reducaoMargem!.toFixed(3)).toBe("29.575");
    expect(d7.perdaMargem!.toFixed(4)).toBe("0.4079");
    expect(d7.volumeAdicional!.toFixed(4)).toBe("0.6890");

    const d10 = simularDesconto({ ...base, desconto: "0.10" });
    // 450 × 0,845 − 350 = 30,25; MO = 30,25 − 67,50 = −37,25; volume 72,5 / 30,25 − 1 = 139,67%
    expect(d10.margemContribuicao!.toFixed(2)).toBe("30.25");
    expect(d10.resultadoOperacional!.toFixed(2)).toBe("-37.25");
    expect(d10.volumeAdicional!.toFixed(4)).toBe("1.3967");
    // 10% no preço vira 58,28% a menos de contribuição.
    expect(d10.perdaMargem!.toFixed(4)).toBe("0.5828");
  });

  it("desconto personalizado e desconto equivalente ao preço negociado", () => {
    const eq = descontoEquivalente(f("500"), "333.33");
    expect(eq.ok).toBe(true);
    if (!eq.ok) return;
    expect(eq.desconto).toBe("0.33334");
    const s = simularDesconto({ ...base, desconto: eq.desconto });
    expect(s.precoCobrado!.toFixed(2)).toBe("333.33");
    expect(descontoEquivalente(f("500"), "500.001").ok).toBe(false);
    expect(descontoEquivalente(f("500"), "600").ok).toBe(false);
    expect(descontoEquivalente(f("500"), "0").ok).toBe(false);
    expect(descontoEquivalente(pend("sem preço"), "400").ok).toBe(false);
  });

  it("descontos extremos não geram divisão por zero, NaN nem Infinity", () => {
    for (const desconto of ["0.9999", "0.99999", "0.999999", "0.9999999999"]) {
      const s = simularDesconto({ ...base, desconto });
      semNaNNemInfinito(s);
    }
    const zero = simularDesconto({ ...base, desconto: "0.999999" });
    expect(zero.precoCobrado).toBeNull();
    expect(zero.erros.map((e) => e.codigo)).toContain("PRECO_COBRADO_INVALIDO");
    const negativo = simularDesconto({ ...base, desconto: "0.5" });
    expect(negativo.impossivelCompensar).toBe(true);
    expect(negativo.volumeAdicional).toBeNull();
    for (const invalido of ["1", "-0.1", "NaN", "Infinity", "1e-2"]) {
      expect(simularDesconto({ ...base, desconto: invalido }).precoCobrado).toBeNull();
    }
  });

  it("precisão decimal: 0,1 + 0,2 não vira 0,30000000000000004", () => {
    const s = simularDesconto({ ...base, percentualVariavel: f("0.3"), percentualVariavelTabela: percentualVariavelDe({ tributos: f("0.1"), despesasVariaveis: f("0.2"), condicaoPagamento: f("0") }), desconto: "0" });
    expect(s.margemContribuicao!.toString()).toBe("0");
    expect(s.reducaoMargem!.toString()).toBe("0");
  });
});

describe("Fase 06: condições de pagamento (cenário 10)", () => {
  it("compara PIX, crédito à vista e crédito em 10x contra a referência", () => {
    const linhas = compararCondicoes(
      { precoTabela: f("500"), custo: f("350"), desconto: "0", limiteVendedor: "0.05", tributos: f("0.10"), despesasVariaveis: f("0.03"), despesasFixasRateadas: f("0.15", "estimada") },
      [
        { codigo: "PIX", nome: "Pix", taxa: f("0") },
        { codigo: "CREDITO-VISTA", nome: "Crédito à vista", taxa: f("0.025") },
        { codigo: "CREDITO-10X", nome: "Crédito 10x", taxa: f("0.09") },
        { codigo: "BOLETO", nome: "Boleto", taxa: pend("sem taxa") },
      ],
      "CREDITO-VISTA",
    );
    const por = Object.fromEntries(linhas.map((l) => [l.codigo, l]));
    // PIX: 500 × 0,87 − 350 = 85; 10x: 500 × 0,78 − 350 = 40; referência 72,50
    expect(por.PIX!.simulacao.margemContribuicao!.toFixed(2)).toBe("85.00");
    expect(por.PIX!.diferencaReferencia!.toFixed(2)).toBe("12.50");
    expect(por["CREDITO-10X"]!.diferencaReferencia!.toFixed(2)).toBe("-32.50");
    expect(por["CREDITO-VISTA"]!.ehReferencia).toBe(true);
    expect(por.BOLETO!.simulacao.margemContribuicao).toBeNull();
    expect(por.BOLETO!.diferencaReferencia).toBeNull();
  });
});

describe("Fase 06: bateria usada VOL-60 (cenários 11 a 14)", () => {
  const base = {
    precoTabela: f("500"),
    custo: f("350"),
    percentualVariavel: VAR,
    adicionalSemDevolucao: f("70"),
    percentualVariavelAdicional: f("0.15"),
    beneficioLiquidoBateriaUsada: f("70"),
    custoJaAbateBateriaUsada: false,
  };

  it.each([
    ["0", "500.00", "570.00"],
    ["0.07", "465.00", "535.00"],
    ["0.10", "450.00", "520.00"],
  ])("desconto %s: com devolução %s, sem devolução %s (adicional sem desconto)", (desconto, com, sem) => {
    const r = simularBateriaUsada({ ...base, desconto });
    expect(r.comDevolucao!.receita.toFixed(2)).toBe(com);
    expect(r.semDevolucao!.receita.toFixed(2)).toBe(sem);
  });

  it("margens com 10%: com devolução 30,25 + 70 = 100,25; sem devolução 30,25 + 59,50 = 89,75", () => {
    const r = simularBateriaUsada({ ...base, desconto: "0.10" });
    expect(r.comDevolucao!.margemContribuicao.toFixed(2)).toBe("100.25");
    expect(r.semDevolucao!.margemContribuicao.toFixed(2)).toBe("89.75");
    expect(r.diferencaMargem!.toFixed(2)).toBe("-10.50");
    // 70 / 0,85 = 82,3529 → 82,36
    expect(r.adicionalMinimoParaCompensar!.toFixed(2)).toBe("82.36");
    expect(r.adicionalCompensaBeneficio).toBe(false);
  });

  it("bloqueia benefício duplicado", () => {
    const r = simularBateriaUsada({ ...base, desconto: "0", custoJaAbateBateriaUsada: true });
    expect(r.erros.map((e) => e.codigo)).toContain("BENEFICIO_DUPLICADO");
    expect(r.comDevolucao).toBeNull();
  });
});

describe("Fase 06: visão do Vendedor (cenários 19 e 20)", () => {
  const base = { precoTabela: f("500"), limiteVendedor: "0.05", politicaVigente: true, produtoAtivo: true, devolve: true, adicionalSemDevolucao: f("70") };

  it("dentro do limite, acima do limite e total sem devolução", () => {
    const d5 = simularVendaVendedor({ ...base, desconto: "0.05" });
    expect(d5.situacao).toBe("dentro_politica");
    expect(d5.precoMinimoAutorizado!.toFixed(2)).toBe("475.00");
    const d7 = simularVendaVendedor({ ...base, desconto: "0.07", devolve: false });
    expect(d7.situacao).toBe("autorizacao_gestor");
    expect(d7.totalCobrado!.toFixed(2)).toBe("535.00");
    expect(d7.descontoReais!.toFixed(2)).toBe("35.00");
  });

  it("limite absoluto com arredondamento para cima: 10,06 com 10% → mínimo 9,06", () => {
    const r = simularVendaVendedor({ ...base, precoTabela: f("10.06"), limiteVendedor: "0.10", desconto: "0.10" });
    expect(r.precoMinimoAutorizado!.toFixed(2)).toBe("9.06");
    expect(r.precoCobrado!.toFixed(2)).toBe("9.05");
    expect(r.situacao).toBe("autorizacao_gestor");
  });

  it.each([
    ["sem política", { politicaVigente: false }],
    ["sem limite", { limiteVendedor: null }],
    ["produto inativo", { produtoAtivo: false }],
    ["preço ausente", { precoTabela: pend("sem preço") }],
    ["adicional ausente sem devolução", { devolve: false, adicionalSemDevolucao: pend("sem regra") }],
  ])("bloqueia autorização automática: %s", (_nome, troca) => {
    const r = simularVendaVendedor({ ...base, desconto: "0", ...troca });
    expect(r.situacao).toBe("dados_insuficientes");
    semNaNNemInfinito(r);
  });

  it("o resultado do Vendedor não tem nenhum campo de custo ou margem", () => {
    const r = simularVendaVendedor({ ...base, desconto: "0.03" });
    expect(Object.keys(r).join()).not.toMatch(/custo|margem|contribuicao|operacional|beneficio/i);
  });
});
