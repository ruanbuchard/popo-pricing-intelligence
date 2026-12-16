import { describe, expect, it } from "vitest";
import { composicaoPreco, montarRegua } from "./regua-precos";

const VOL60 = { atual: "500", cobertura: "414.21", equilibrio: "503.597122302158273381294964028777", alvo: "588.24" };

describe("régua de preços", () => {
  it("VOL-60: preço atual entre a cobertura e o equilíbrio, em vermelho", () => {
    const r = montarRegua(VOL60, "contribuicao_insuficiente");
    expect(r.suficiente).toBe(true);
    if (!r.suficiente) return;
    expect(r.tomAtual).toBe("negativo");
    expect(r.marcadores.map((m) => m.chaves[0])).toEqual(["cobertura", "atual", "equilibrio", "alvo"]);
    expect(r.faixas).toHaveLength(4);
    expect(r.conclusao).toBe(true);
  });
  it("meta atingida: verde só para o preço atual", () => {
    const r = montarRegua({ ...VOL60, atual: "600" }, "atinge_meta");
    expect(r.suficiente && r.tomAtual).toBe("positivo");
  });
  it("abaixo da meta: âmbar", () => {
    const r = montarRegua({ ...VOL60, atual: "550" }, "abaixo_meta");
    expect(r.suficiente && r.tomAtual).toBe("atencao");
  });
  it("sem preço atual: sem régua e sem conclusão", () => {
    const r = montarRegua({ ...VOL60, atual: null }, "dados_insuficientes");
    expect(r.suficiente).toBe(false);
  });
  it("sem nenhuma referência: sem régua", () => {
    expect(montarRegua({ atual: "500", cobertura: null, equilibrio: null, alvo: null }, "dados_insuficientes").suficiente).toBe(false);
  });
  it("referência ausente: régua parcial, neutra, sem conclusão nem faixas", () => {
    const r = montarRegua({ ...VOL60, alvo: null }, "contribuicao_insuficiente");
    expect(r.suficiente).toBe(true);
    if (!r.suficiente) return;
    expect(r.conclusao).toBe(false);
    expect(r.tomAtual).toBe("neutro");
    expect(r.faixas).toBeNull();
    expect(r.avisos.join(" ")).toMatch(/Preço-alvo: sem valor/);
  });
  it("negativo, zero e não numérico ficam fora da régua", () => {
    const r = montarRegua({ ...VOL60, equilibrio: "-10", alvo: "abc", cobertura: "0" }, "contribuicao_insuficiente");
    expect(r.suficiente).toBe(false);
    expect(r.avisos.filter((a) => /inválido/.test(a))).toHaveLength(3);
  });
  it("valores iguais aparecem juntos no mesmo ponto", () => {
    const r = montarRegua({ atual: "500", cobertura: "400", equilibrio: "500", alvo: "500.00" }, "abaixo_meta");
    if (!r.suficiente) throw new Error();
    const junto = r.marcadores.find((m) => m.chaves.length === 3);
    expect(junto?.chaves.sort()).toEqual(["alvo", "atual", "equilibrio"]);
    expect(r.avisos.join(" ")).toMatch(/mesmo valor/);
  });
  it("todas as referências iguais não dividem por zero", () => {
    const r = montarRegua({ atual: "100", cobertura: "100", equilibrio: "100", alvo: "100" }, "atinge_meta");
    if (!r.suficiente) throw new Error();
    expect(r.marcadores).toHaveLength(1);
    expect(r.marcadores[0]!.posicao).toBeGreaterThan(0);
    expect(r.marcadores[0]!.posicao).toBeLessThan(100);
  });
  it("preço extremo vai para a borda, marcado como fora da escala", () => {
    const r = montarRegua({ ...VOL60, atual: "50000" }, "atinge_meta");
    if (!r.suficiente) throw new Error();
    const atual = r.marcadores.find((m) => m.chaves.includes("atual"))!;
    expect(atual.foraDaEscala).toBe("acima");
    expect(atual.posicao).toBe(100);
    expect(r.marcadores.filter((m) => !m.chaves.includes("atual")).every((m) => m.posicao > 0 && m.posicao < 100)).toBe(true);
  });
  it("referências fora de ordem: sem faixas e com aviso", () => {
    const r = montarRegua({ atual: "500", cobertura: "600", equilibrio: "550", alvo: "700" }, "contribuicao_insuficiente");
    if (!r.suficiente) throw new Error();
    expect(r.faixas).toBeNull();
    expect(r.avisos.join(" ")).toMatch(/ordem esperada/);
  });
  it("posições ficam entre 0 e 100", () => {
    const r = montarRegua(VOL60, "contribuicao_insuficiente");
    if (!r.suficiente) throw new Error();
    for (const m of r.marcadores) expect(m.posicao).toBeGreaterThanOrEqual(0);
    for (const m of r.marcadores) expect(m.posicao).toBeLessThanOrEqual(100);
  });
});

describe("composição do preço", () => {
  const entrada = { preco: "500", custo: "350", tributos: "0.1", despesasVariaveis: "0.03", taxaRecebimento: "0.025", rateioFixas: "0.15" };
  it("VOL-60: parcelas somam o preço e o resultado confere com o motor (−R$ 2,50)", () => {
    const c = composicaoPreco(entrada, "-2.5");
    if (!c.calculada) throw new Error();
    expect(c.parcelas.map((p) => p.valor)).toEqual(["350", "50", "15", "12.5", "75", "-2.5"]);
    expect(c.confereComMotor).toBe(true);
    expect(c.parcelas.reduce((s, p) => s + Number(p.valor), 0)).toBe(500);
  });
  it("resultado diferente do motor é sinalizado", () => {
    const c = composicaoPreco(entrada, "-2.49");
    expect(c.calculada && c.confereComMotor).toBe(false);
  });
  it("dado ausente: não calcula e diz o que falta (nada vira zero)", () => {
    const c = composicaoPreco({ ...entrada, custo: null }, null);
    expect(c).toEqual({ calculada: false, faltantes: ["custo"] });
  });
  it("preço-alvo comercial do VOL-60: resultado de R$ 58,8268 (R$ 58,83)", () => {
    const c = composicaoPreco({ ...entrada, preco: "588.24" }, "58.8268");
    if (!c.calculada) throw new Error();
    expect(c.parcelas.at(-1)!.valor).toBe("58.8268");
    expect(c.confereComMotor).toBe(true);
  });
  it("precisão: centavos não se perdem em preços quebrados", () => {
    const c = composicaoPreco({ ...entrada, preco: "414.21" }, null);
    if (!c.calculada) throw new Error();
    expect(c.parcelas.at(-1)!.valor).toBe("-62.12405");
  });
});
