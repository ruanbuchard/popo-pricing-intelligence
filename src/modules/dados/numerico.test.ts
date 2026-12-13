import { describe, expect, it } from "vitest";
import { custoVigente } from "./parametros";
import { paraDado, paraDadoSeguro, selecionarComTexto } from "./numerico";

describe("REV-04: numeric do banco → texto → Dado", () => {
  it("pede cada coluna numérica como texto ao PostgREST", () => {
    expect(selecionarComTexto(["preco", "taxa"], ["id", "status_dado"])).toBe("id,status_dado,preco:preco::text,taxa:taxa::text");
  });
  it("recusa nomes de coluna que poderiam alterar a consulta", () => {
    expect(() => selecionarComTexto(["preco),x(:"])).toThrow();
  });
  it("preserva o texto exato, inclusive no limite de precisão das colunas", () => {
    for (const v of ["9999999999.9999", "0.0001", "0.999999", "0.000001", "350.0000", "200000.0000"]) {
      const r = paraDado(v, "ficticia", "Valor");
      expect(r.ok && r.dado.valor).toBe(v);
    }
  });
  it("recusa number do JavaScript em vez de convertê-lo em texto", () => {
    const r = paraDado(350, "ficticia", "Custo");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.motivo).toContain("::text");
    expect(paraDadoSeguro(0.1, "estimada", "Taxa").valor).toBeNull();
  });
  it("valor ausente vira pendente, nunca zero", () => {
    const r = paraDado(null, "pendente", "Custo");
    expect(r.ok && r.dado).toMatchObject({ valor: null, status: "pendente" });
  });
  it("recusa combinações inconsistentes de valor e status", () => {
    expect(paraDado(null, "confirmada", "Custo").ok).toBe(false);
    expect(paraDado("10.00", "pendente", "Custo").ok).toBe(false);
    expect(paraDado("10.00", "real", "Custo").ok).toBe(false);
    expect(paraDado("1e3", "estimada", "Custo").ok).toBe(false);
    expect(paraDado("10,50", "estimada", "Custo").ok).toBe(false);
  });
});

describe("custo vigente sem sobrescrever o histórico", () => {
  const linhas = [
    { id: "a", vigencia_inicio: "2026-01-01", custo_unitario: "300.0000", status_dado: "ficticia", corrige_id: null, criado_em: "2026-01-01T00:00:00Z" },
    { id: "b", vigencia_inicio: "2026-06-01", custo_unitario: "350.0000", status_dado: "ficticia", corrige_id: null, criado_em: "2026-06-01T00:00:00Z" },
    { id: "c", vigencia_inicio: "2026-06-01", custo_unitario: "355.0000", status_dado: "estimada", corrige_id: "b", criado_em: "2026-06-02T00:00:00Z" },
    { id: "d", vigencia_inicio: "2027-01-01", custo_unitario: "400.0000", status_dado: "ficticia", corrige_id: null, criado_em: "2026-07-01T00:00:00Z" },
  ];
  it("usa a vigência mais recente até a data e a correção no lugar do corrigido", () => {
    expect(custoVigente(linhas, "2026-03-01", "Custo")).toEqual({ valor: "300.0000", status: "ficticia" });
    expect(custoVigente(linhas, "2026-12-13", "Custo")).toEqual({ valor: "355.0000", status: "estimada" });
    expect(custoVigente(linhas, "2027-02-01", "Custo").valor).toBe("400.0000");
  });
  it("sem registro vigente, o custo fica pendente", () => {
    expect(custoVigente(linhas, "2025-01-01", "Custo")).toMatchObject({ valor: null, status: "pendente" });
  });
});
