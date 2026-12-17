import { describe, expect, it } from "vitest";
import { lerDuplicacao, lerFormularioProjecao, somarParticipacoes } from "./formulario";

const P1 = "00000000-0000-0000-0000-0000000000a1";
const P2 = "00000000-0000-0000-0000-0000000000a2";
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const base = { nome: "Cenário teste", status_dado: "ficticia", origem: "Teste", data_referencia: "2027-01-10", responsavel: "Gestor" };

describe("F10-R01: formulário de projeções", () => {
  it("projeção agregada: valores em formato brasileiro viram texto decimal", () => {
    const r = lerFormularioProjecao(
      fd({ ...base, modo: "consolidado", codigo: "cen-1", competencia: "2027-02", receita_bruta: "200.000,00", descontos: "0", tributos: "20.000", cmv: "119.000", despesas_variaveis: "6.000", taxas_financeiras: "5.000", despesas_fixas: "30.000" }),
      [],
      [],
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.cabecalho.codigo).toBe("CEN-1");
    expect(r.dados.cabecalho.competencia).toBe("2027-02-01");
    expect(r.dados.cabecalho.receita_bruta).toBe("200000");
    expect(r.dados.itens).toEqual([]);
  });

  it("valor em branco exige qualidade Pendente (ausente não vira zero)", () => {
    const r = lerFormularioProjecao(fd({ ...base, modo: "consolidado", codigo: "CEN-2", competencia: "2027-02", receita_bruta: "1000" }), [], []);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros.status_dado).toContain("Pendente");
    const p = lerFormularioProjecao(fd({ ...base, status_dado: "pendente", modo: "consolidado", codigo: "CEN-2", competencia: "2027-02", receita_bruta: "1000" }), [], []);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.dados.cabecalho.cmv).toBeNull();
  });

  it("composição: só baterias com quantidade entram; percentuais viram fração", () => {
    const r = lerFormularioProjecao(
      fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "10", [`d_${P1}`]: "5", [`p_${P1}`]: "", m_PIX: "60", "m_CREDITO-3X": "40" }),
      [P1, P2],
      ["PIX", "CREDITO-3X", "DEBITO"],
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.itens).toEqual([{ produto_id: P1, quantidade: "10", preco_venda: null, desconto: "0.05", custo_unitario: null }]);
    expect(r.dados.modalidades).toEqual([
      { condicao_codigo: "PIX", participacao: "0.6" },
      { condicao_codigo: "CREDITO-3X", participacao: "0.4" },
    ]);
  });

  it("participações que não somam 100% são recusadas antes do banco", () => {
    const r = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "10", m_PIX: "60", m_DEBITO: "30" }), [P1], ["PIX", "DEBITO"]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros.modalidades).toContain("90%");
  });

  it("QA-02: 0% vale como modalidade não participante e não é gravado; negativo e acima de 100% são recusados", () => {
    const r = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "10", m_PIX: "100", m_DEBITO: "0", "m_CREDITO-3X": "0,00" }), [P1], ["PIX", "DEBITO", "CREDITO-3X"]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dados.modalidades).toEqual([{ condicao_codigo: "PIX", participacao: "1" }]);
    const so0 = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "10", m_PIX: "0" }), [P1], ["PIX"]);
    expect(so0.ok).toBe(false);
    if (!so0.ok) expect(so0.erros.modalidades).toContain("pelo menos uma");
    const neg = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "10", m_PIX: "110", m_DEBITO: "-10" }), [P1], ["PIX", "DEBITO"]);
    expect(neg.ok).toBe(false);
    if (!neg.ok) {
      expect(neg.erros.m_PIX).toContain("0% a 100%");
      expect(neg.erros.m_DEBITO).toContain("0% a 100%");
    }
  });

  it("QA-02: soma em tempo real das participações (em branco e 0 não contam; valor ilegível devolve null)", () => {
    expect(somarParticipacoes(["60", "", "0", "40"])).toEqual({ total: "100", faltam: "0", completa: true });
    expect(somarParticipacoes(["33,33", "33,33", "33,33"])).toEqual({ total: "99.99", faltam: "0.01", completa: false });
    expect(somarParticipacoes(["", ""])).toEqual({ total: "0", faltam: "100", completa: false });
    expect(somarParticipacoes(["12.5"])).toBeNull();
    expect(somarParticipacoes(["70", "50"])).toEqual({ total: "120", faltam: "-20", completa: false });
  });

  it("aceita participações decimais que somam exatamente 100%", () => {
    const r = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "1", m_PIX: "33,33", m_DEBITO: "33,33", m_X: "33,34" }), [P1], ["PIX", "DEBITO", "X"]);
    expect(r.ok).toBe(true);
  });

  it("recusa quantidade zero, desconto de 100% e composição vazia", () => {
    const r = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", [`q_${P1}`]: "0", [`q_${P2}`]: "2", [`d_${P2}`]: "100", m_PIX: "100" }), [P1, P2], ["PIX"]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros[`q_${P1}`]).toBeDefined();
    expect(r.erros[`d_${P2}`]).toBeDefined();
    const vazia = lerFormularioProjecao(fd({ ...base, modo: "composicao", codigo: "MIX-T", competencia: "2027-03", m_PIX: "100" }), [P1], ["PIX"]);
    expect(vazia.ok).toBe(false);
    if (!vazia.ok) expect(vazia.erros.itens).toBeDefined();
  });

  it("edição não aceita mudar código nem mês", () => {
    const r = lerFormularioProjecao(fd({ ...base, id: "d0000000-0000-0000-0010-00000000d001", modo: "consolidado", codigo: "OUTRO", competencia: "2030-01", receita_bruta: "1", descontos: "0", tributos: "0", cmv: "0", despesas_variaveis: "0", taxas_financeiras: "0", despesas_fixas: "0" }), [], []);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.cabecalho.codigo).toBeUndefined();
      expect(r.dados.cabecalho.competencia).toBeUndefined();
    }
  });

  it("duplicação valida código, nome e mês", () => {
    expect(lerDuplicacao(fd({ origem_id: "d0000000-0000-0000-0010-00000000d001", codigo: "ref-b", nome: "Cenário B", competencia: "2027-02" }))).toEqual({
      ok: true, origem: "d0000000-0000-0000-0010-00000000d001", codigo: "REF-B", nome: "Cenário B", competencia: "2027-02-01",
    });
    expect(lerDuplicacao(fd({ origem_id: "x", codigo: "R", nome: "", competencia: "" })).ok).toBe(false);
  });
});
