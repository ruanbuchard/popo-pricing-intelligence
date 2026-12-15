import { beforeEach, describe, expect, it } from "vitest";
import { montarAnaliseInvestimentos, montarRentabilidade } from "@/modules/analise/rentabilidade";
import type { RegistroCapital, RegistroInvestimento } from "@/modules/dados/capital-investimentos";
import { projetarResultado, type Dado } from "@/modules/pricing-engine";
import { contextoInvestimentos, contextoRentabilidade } from "./contexto";
import { zerarLimites } from "./limites";
import { INSTRUCOES, PROMPT_VERSAO } from "./prompt";
import { provedorSimulado } from "./provedor";
import { executarAnalise } from "./servico";
import { validarResposta } from "./validacao";

const d = (valor: string): Dado => ({ valor, status: "ficticia" });
const projecao = { id: "p1", codigo: "REF-2027-01", nome: "Referência", competencia: "2027-01-01", modo: "consolidado" as const, statusDado: "ficticia", observacoes: null };
const dre = projetarResultado({
  modo: "consolidado",
  receitaBruta: { dado: d("200000"), origem: "x" },
  descontos: { dado: d("0"), origem: "x" },
  tributos: { dado: d("20000"), origem: "x" },
  cmv: { dado: d("119000"), origem: "x" },
  despesasVariaveis: { dado: d("6000"), origem: "x" },
  taxasFinanceiras: { dado: d("5000"), origem: "x" },
  despesasFixas: { dado: d("30000"), origem: "x" },
});
const capital: RegistroCapital = {
  id: "c1", segmento: "baterias", competencia: "2027-01-01", momento: "referencia", modo: "consolidado", criterio: "x", status: "ficticia",
  origem: "x", dataReferencia: "2027-01-31", responsavel: "x", observacoes: null, ativo: true, valores: { capital_consolidado: "320000" },
  entrada: { modo: "consolidado", capitalInformado: d("320000") },
};

function investimento(codigo: string, periodos: Array<[string, string]>, tma: string | null, inicial = "10000"): RegistroInvestimento {
  return {
    id: `id-${codigo}`, codigo, nome: codigo, categoria: "marketing", descricao: null, dataInicio: "2027-01-01", horizonte: periodos.length, periodicidade: "mensal",
    modoFluxo: "variavel", tmaPeriodicidade: "mensal", premissas: null, status: "ficticia", origem: "x", dataReferencia: "2027-01-01", responsavel: "x", ativo: true,
    valores: { investimento_inicial: inicial, tma }, fluxos: [],
    entrada: { investimentoInicial: inicial, periodicidade: "mensal", periodos: periodos.map(([beneficio, custo]) => ({ beneficio, custo })), valorResidual: "0", tma, tmaPeriodicidade: "mensal" },
  };
}

describe("Contexto de rentabilidade (Fase 11)", () => {
  const ctx = contextoRentabilidade(montarRentabilidade(projecao, dre, [capital]));
  const ev = (id: string) => ctx.evidencias.find((e) => e.id === id);
  it("leva os indicadores oficiais formatados", () => {
    expect(ev("rentabilidade.retornoOperacional")?.exibicao).toBe("6,25%");
    expect(ev("rentabilidade.margemOperacional")?.exibicao).toBe("10,00%");
    expect(ev("rentabilidade.capital")?.exibicao).toBe("R$ 320.000,00");
    expect(ev("rentabilidade.retornoAnualSimples")?.rotulo).toMatch(/12 meses iguais/);
  });
  it("não usa capital de outro mês", () => {
    const outro = contextoRentabilidade(montarRentabilidade(projecao, dre, [{ ...capital, competencia: "2027-02-01" }]));
    expect(outro.evidencias.find((e) => e.id === "rentabilidade.retornoOperacional")?.valor).toBeNull();
    expect(outro.pendencias.length + outro.alertas.length).toBeGreaterThan(0);
  });
  it("limitações: não é ROIC, ROE nem ROA", () => {
    expect(ctx.limitacoes.join(" ")).toMatch(/ROIC/);
  });
});

describe("Contexto de investimentos (Fase 11)", () => {
  const regs = [investimento("INV-A", [["6000", "0"], ["6000", "0"]], "0.10"), investimento("INV-B", Array.from({ length: 24 }, () => ["1200", "200"] as [string, string]), "0.015", "24000")];
  const a = montarAnaliseInvestimentos(regs, { projeto: "id-INV-A", comparar: ["id-INV-A", "id-INV-B"], ajustes: {}, digitado: {}, erros: [] });
  const ctx = contextoInvestimentos(a);
  const ev = (id: string) => ctx.evidencias.find((e) => e.id === id);
  it("indicadores do projeto e dos comparados", () => {
    expect(ev("investimento.roi")?.exibicao).toBe("20,00%");
    expect(ev("investimento.vpl")?.exibicao).toBe("R$ 413,22");
    expect(ev("investimento.tir")?.exibicao).toBe("13,07%");
    expect(ev("investimento.tir")?.rotulo).toMatch(/mensal/);
    expect(ev("comparacao.INV-B.vpl")?.valor?.startsWith("-")).toBe(true);
  });
  it("alerta de horizontes diferentes e de que ROI não elege o melhor", () => {
    expect(ctx.alertas.join(" ")).toMatch(/horizontes diferentes/);
    expect(ctx.alertas.join(" ")).toMatch(/não é automaticamente o melhor/);
  });
  it("número inventado (retorno garantido) é removido", () => {
    const base = { resumoExecutivo: "R.", respostaPergunta: "R.", foraDoContexto: false, estimativas: [], hipoteses: [], riscos: [], oportunidades: [], recomendacoes: [], dadosPendentes: [], limitacoes: [] };
    const r = validarResposta({ ...base, fatos: [{ texto: "O retorno garantido é de R$ 5.000,00.", evidencias: ["investimento.vpl"] }] }, ctx, "Qual o retorno?");
    expect(r.numerosNaoEncontrados).toContain("R$ 5.000,00");
  });
  it("prompt v1.3.0 com regras de ROI, VPL e TIR", () => {
    expect(PROMPT_VERSAO).toBe("analista-financeiro-v1.3.0");
    expect(INSTRUCOES).toMatch(/TIR mensal e TIR anual são diferentes/);
    expect(INSTRUCOES).toMatch(/nunca use o ROI como único critério/);
    expect(INSTRUCOES).toMatch(/não tem Payback igual a zero/);
  });
});

describe("Fluxo completo com o provedor simulado", () => {
  beforeEach(() => zerarLimites());
  for (const tipo of ["rentabilidade", "investimentos"] as const) {
    it(`análise de ${tipo}`, async () => {
      const r = await executarAnalise(
        { tipo, parametros: {} },
        {
          estado: { ativa: true, config: { provedor: "mock", modelo: "mock", chave: null, timeoutMs: 1000, maxTokens: 1000, limiteUsuarioHora: 10, limiteGlobalDia: 100 } } as never,
          usuario: { id: "u", papel: "gestor" },
          carregarContexto: async () =>
            tipo === "rentabilidade"
              ? contextoRentabilidade(montarRentabilidade(projecao, dre, [capital]))
              : contextoInvestimentos(montarAnaliseInvestimentos([investimento("INV-A", [["6000", "0"], ["6000", "0"]], "0.10")], { projeto: undefined, comparar: [], ajustes: {}, digitado: {}, erros: [] })),
          provedor: () => provedorSimulado(),
          registrar: () => undefined,
        },
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.tipo).toBe(tipo);
    });
  }
});
