import { beforeEach, describe, expect, it } from "vitest";
import { montarAnaliseDRE } from "@/modules/analise/resultado";
import type { ProjecaoCarregada } from "@/modules/dados/projecoes";
import type { ValorComOrigem } from "@/modules/pricing-engine";
import { AVISOS_DRE, contextoDRE, contextoParaModelo } from "./contexto";
import { zerarLimites } from "./limites";
import { INSTRUCOES, PROMPT_VERSAO, montarPedido } from "./prompt";
import { provedorSimulado } from "./provedor";
import { executarAnalise } from "./servico";
import { validarResposta } from "./validacao";

const v = (valor: string): ValorComOrigem => ({ dado: { valor, status: "ficticia" }, origem: "Informado na projeção REF" });

function projecao(despesasFixas = "30000"): ProjecaoCarregada {
  return {
    projecao: { id: "p1", codigo: "REF-2027-01", nome: "Cenário de referência", competencia: "2027-01-01", modo: "consolidado", statusDado: "ficticia", observacoes: null },
    entrada: {
      modo: "consolidado",
      receitaBruta: v("200000"),
      descontos: v("0"),
      tributos: v("20000"),
      cmv: v("119000"),
      despesasVariaveis: v("6000"),
      taxasFinanceiras: v("5000"),
      despesasFixas: v(despesasFixas),
    },
    itens: [],
    modalidades: [],
    criterioDespesasFixas: "Valor agregado informado pelo gestor na projeção.",
  };
}

describe("Contexto de DRE para o analista (Fase 10)", () => {
  const ctx = contextoDRE(montarAnaliseDRE(projecao(), {}));
  const valor = (id: string) => ctx.evidencias.find((e) => e.id === id);

  it("leva os indicadores oficiais do motor, formatados", () => {
    expect(valor("dre.linha.margemContribuicao")?.exibicao).toBe("R$ 50.000,00");
    expect(valor("dre.linha.resultadoOperacional")?.exibicao).toBe("R$ 20.000,00");
    expect(valor("dre.indicador.margemContribuicaoPercentual")?.exibicao).toBe("25,00%");
    expect(valor("dre.indicador.margemOperacional")?.exibicao).toBe("10,00%");
    expect(valor("dre.indicador.pontoEquilibrio")?.exibicao).toBe("R$ 120.000,00");
    expect(valor("dre.indicador.margemSegurancaPercentual")?.exibicao).toBe("40,00%");
    expect(valor("sensibilidade.fat-10.resultadoOperacional")?.exibicao).toBe("R$ 15.000,00");
  });

  it("diferencia lucro bruto, contribuição e resultado, e não tem lucro líquido", () => {
    expect(valor("dre.linha.lucroBruto")).toBeDefined();
    expect(valor("dre.linha.lucroBruto.percentualReceitaLiquida")?.exibicao).toBe("33,89%");
    expect(ctx.evidencias.some((e) => /l[íi]quido/i.test(e.id) || /lucro l[íi]quido/i.test(e.rotulo))).toBe(false);
    expect(ctx.avisos).toEqual(AVISOS_DRE);
    expect(ctx.avisos.join(" ")).toMatch(/não um resultado realizado/);
  });

  it("identifica as premissas e o modo da projeção", () => {
    expect(ctx.parametros.find((p) => p.rotulo === "Modo")?.valor).toMatch(/não decorre do catálogo/);
    expect(ctx.hipoteses.join(" ")).toMatch(/não são vendas realizadas/);
  });

  it("margem de segurança negativa aparece como alerta", () => {
    const c = contextoDRE(montarAnaliseDRE(projecao("60000"), {}));
    expect(c.evidencias.find((e) => e.id === "dre.indicador.margemSegurancaPercentual")?.exibicao).toBe("-20,00%");
    expect(c.alertas.join(" ")).toMatch(/Margem de segurança negativa/);
  });

  it("inclui o cenário simulado quando há variações", () => {
    const c = contextoDRE(montarAnaliseDRE(projecao(), { faturamento: "-0.1" }));
    expect(c.evidencias.find((e) => e.id === "simulacao.resultadoOperacional.simulado")?.exibicao).toBe("R$ 15.000,00");
    expect(c.evidencias.find((e) => e.id === "simulacao.resultadoOperacional.diferenca")?.exibicao).toBe("R$ -5.000,00");
  });

  it("dados ausentes viram pendência, nunca zero", () => {
    const p = projecao();
    p.entrada = { ...p.entrada, despesasFixas: { dado: { valor: null, status: "pendente" }, origem: "x" } } as typeof p.entrada;
    const c = contextoDRE(montarAnaliseDRE(p, {}));
    expect(c.evidencias.find((e) => e.id === "dre.linha.resultadoOperacional")?.valor).toBeNull();
    expect(c.pendencias.length).toBeGreaterThan(0);
  });
});

describe("Prompt v1.2.0 com regras da DRE", () => {
  it("versão nova e regras de projeção, lucro líquido e equilíbrio", () => {
    expect(PROMPT_VERSAO).toBe("analista-financeiro-v1.2.0");
    expect(INSTRUCOES).toMatch(/não resultado realizado/);
    expect(INSTRUCOES).toMatch(/Lucro líquido nunca existe/);
    expect(INSTRUCOES).toMatch(/ponto de equilíbrio mensal/);
    expect(INSTRUCOES).toMatch(/médias simples do catálogo não são margens globais/);
  });

  it("o contexto enviado ao modelo leva só evidências e fundamentos, sem ids internos", () => {
    const ctx = contextoDRE(montarAnaliseDRE(projecao(), {}));
    const json = JSON.stringify(contextoParaModelo(ctx));
    expect(json).not.toContain('"p1"');
    expect(montarPedido(ctx, "Quanto preciso faturar?").entrada).toContain("Quanto preciso faturar?");
  });
});

describe("Validação de uma resposta sobre a DRE", () => {
  const ctx = contextoDRE(montarAnaliseDRE(projecao(), {}));
  const base = {
    resumoExecutivo: "Resumo.",
    respostaPergunta: "Resposta.",
    foraDoContexto: false,
    estimativas: [],
    hipoteses: [],
    riscos: [],
    oportunidades: [],
    recomendacoes: [],
    dadosPendentes: [],
    limitacoes: [],
  };

  it("aceita número copiado da evidência citada", () => {
    const r = validarResposta({ ...base, fatos: [{ texto: "O ponto de equilíbrio projetado é R$ 120.000,00.", evidencias: ["dre.indicador.pontoEquilibrio"] }] }, ctx, "Quanto preciso faturar?");
    expect(r.naoValidados).toEqual([]);
  });

  it("remove número inventado (por exemplo, um lucro líquido) e sinaliza", () => {
    const r = validarResposta({ ...base, fatos: [{ texto: "O lucro líquido seria R$ 14.000,00.", evidencias: ["dre.linha.resultadoOperacional"] }] }, ctx, "Qual o lucro?");
    expect(r.numerosNaoEncontrados).toContain("R$ 14.000,00");
    expect(r.resposta.fatos[0]!.texto).toContain("[valor não confirmado]");
  });

  it("afirmação sem indicador vai para os não validados", () => {
    const r = validarResposta({ ...base, fatos: [{ texto: "A empresa lucrou no mês.", evidencias: [] }] }, ctx, "Qual o lucro?");
    expect(r.naoValidados.length).toBe(1);
  });
});

describe("Análise de DRE com o provedor simulado", () => {
  beforeEach(() => zerarLimites());
  it("percorre o fluxo completo e devolve tipo dre", async () => {
    const r = await executarAnalise(
      { tipo: "dre", parametros: { projecao: "00000000-0000-0000-0000-000000000001" } },
      {
        estado: { ativa: true, config: { provedor: "mock", modelo: "mock", chave: null, timeoutMs: 1000, maxTokens: 1000, limiteUsuarioHora: 10, limiteGlobalDia: 100 } } as never,
        usuario: { id: "u", papel: "gestor" },
        carregarContexto: async () => contextoDRE(montarAnaliseDRE(projecao(), {})),
        provedor: () => provedorSimulado(),
        registrar: () => undefined,
      },
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tipo).toBe("dre");
      expect(r.pergunta).toMatch(/DRE gerencial/);
    }
  });
});
