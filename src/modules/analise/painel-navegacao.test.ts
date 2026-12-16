import { describe, expect, it } from "vitest";
import type { ProdutoPainelTexto } from "./painel";
import { FILTROS_RANKING, filtrarRanking, lerAba, lerFiltroRanking, qualidadePredominante } from "./painel-navegacao";

const p = (x: Partial<ProdutoPainelTexto>) => ({ abaixoEquilibrio: false, abaixoAlvo: false, faltantes: [], margemContribuicaoPercentual: "0.1", classificacao: "abaixo_meta", ...x }) as ProdutoPainelTexto;

describe("abas do dashboard", () => {
  it("abre a visão executiva por padrão", () => expect(lerAba({})).toBe("executiva"));
  it("respeita a aba explícita", () => {
    expect(lerAba({ aba: "custos" })).toBe("custos");
    expect(lerAba({ aba: "executiva", data: "2026-12-01" })).toBe("executiva");
  });
  it("links antigos com filtros de custos continuam na aba de custos", () => {
    expect(lerAba({ data: "2026-12-01" })).toBe("custos");
    expect(lerAba({ base: "reposicao" })).toBe("custos");
  });
  it("aba inválida cai na regra padrão", () => expect(lerAba({ aba: "xpto" })).toBe("executiva"));
});

describe("filtro do ranking", () => {
  const lista = [
    p({ classificacao: "contribuicao_insuficiente", abaixoEquilibrio: true, abaixoAlvo: true }),
    p({ classificacao: "abaixo_meta", abaixoAlvo: true }),
    p({ classificacao: "dados_insuficientes", faltantes: ["custo"], margemContribuicaoPercentual: null }),
  ];
  it("aceita só filtros conhecidos", () => {
    expect(lerFiltroRanking({ filtro: "abaixo_alvo" })).toBe("abaixo_alvo");
    expect(lerFiltroRanking({ filtro: "<script>" })).toBeUndefined();
    expect(lerFiltroRanking({ filtro: "toString" })).toBeUndefined();
  });
  it("mostra exatamente as baterias contadas em cada indicador", () => {
    expect(filtrarRanking(lista, "abaixo_equilibrio")).toHaveLength(1);
    expect(filtrarRanking(lista, "abaixo_alvo")).toHaveLength(2);
    expect(filtrarRanking(lista, "pendentes")).toHaveLength(1);
    expect(filtrarRanking(lista, "margem")).toHaveLength(2);
    expect(filtrarRanking(lista, undefined)).toHaveLength(3);
  });
  it("situações são exclusivas e somam o total", () => {
    const chaves = Object.keys(FILTROS_RANKING).filter((k) => FILTROS_RANKING[k]!.exclusivo);
    expect(chaves.reduce((s, k) => s + filtrarRanking(lista, k).length, 0)).toBe(lista.length);
  });
});

describe("qualidade predominante", () => {
  it("identifica o status mais frequente", () => expect(qualidadePredominante(["ficticia", "ficticia", "estimada"])).toBe("ficticia"));
  it("empate mostra todos os selos", () => expect(qualidadePredominante(["ficticia", "estimada"])).toBeNull());
  it("pendente nunca é escondido", () => expect(qualidadePredominante(["pendente", "pendente", "ficticia"])).toBeNull());
  it("lista vazia", () => expect(qualidadePredominante([])).toBeNull());
});

import { escolherProjecao } from "./painel-navegacao";

describe("projeção da visão executiva", () => {
  const lista = [
    { id: "a", competencia: "2027-12-01" },
    { id: "b", competencia: "2026-12-01" },
    { id: "c", competencia: "2026-11-01" },
  ];
  it("abre a do mês corrente", () => expect(escolherProjecao(lista, "", "2026-12-16")).toEqual({ id: "b", situacao: "mes_corrente" }));
  it("sem projeção no mês, não escolhe uma futura nem passada", () =>
    expect(escolherProjecao(lista, "", "2026-10-05")).toEqual({ id: null, situacao: "sem_mes_corrente" }));
  it("respeita o pedido explícito, mesmo de outro mês", () => expect(escolherProjecao(lista, "a", "2026-12-16")).toEqual({ id: "a", situacao: "pedida" }));
  it("pedido inexistente não é trocado por outra", () => expect(escolherProjecao(lista, "zzz", "2026-12-16")).toEqual({ id: null, situacao: "nao_encontrada" }));
  it("lista vazia", () => expect(escolherProjecao([], "", "2026-12-16")).toEqual({ id: null, situacao: "sem_projecoes" }));
});
