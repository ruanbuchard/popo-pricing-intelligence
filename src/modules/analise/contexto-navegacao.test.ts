import { describe, expect, it, vi } from "vitest";
import { hrefAnalise, mensagemErroSegura, resolverProduto } from "./contexto-navegacao";

const A = "d0000000-0000-0000-0000-00000000a001";
const B = "d0000000-0000-0000-0000-00000000a002";
const produtos = [
  { id: A, codigo: "KRO-60E", marca: "Kronna", modelo: "K60", ativo: true },
  { id: B, codigo: "OLD-1", marca: "Velha", modelo: "V1", ativo: false },
];

describe("hrefAnalise", () => {
  it("leva produto, data, base e modalidade para a tela de destino", () => {
    expect(hrefAnalise("simulador", { produtoId: A, data: "2026-12-16", base: "reposicao", condicao: "CRED-1X" })).toBe(
      `/inteligencia/simulador?produto=${A}&data=2026-12-16&base=reposicao&condicao=CRED-1X`,
    );
  });
  it("omite parâmetros ausentes", () => {
    expect(hrefAnalise("precificacao", { produtoId: A })).toBe(`/inteligencia/precificacao?produto=${A}`);
    expect(hrefAnalise("precificacao", {})).toBe("/inteligencia/precificacao");
  });
});

describe("resolverProduto", () => {
  it("sem bateria na URL, abre na primeira ativa", () => {
    expect(resolverProduto("", null, produtos)).toEqual({ produtoId: A, aviso: null });
  });
  it("bateria válida e ativa é mantida", () => {
    expect(resolverProduto(A, A, produtos)).toEqual({ produtoId: A, aviso: null });
  });
  it("identificador inválido não é trocado por outra bateria", () => {
    const r = resolverProduto("abc", null, produtos);
    expect(r.produtoId).toBeNull();
    expect(r.aviso?.tom).toBe("negativo");
  });
  it("bateria inexistente ou sem acesso não é trocada por outra", () => {
    const r = resolverProduto("d0000000-0000-0000-0000-00000000ffff", "d0000000-0000-0000-0000-00000000ffff", produtos);
    expect(r.produtoId).toBeNull();
    expect(r.aviso?.titulo).toBe("Bateria não encontrada");
  });
  it("bateria inativa é analisada com aviso", () => {
    const r = resolverProduto(B, B, produtos);
    expect(r.produtoId).toBe(B);
    expect(r.aviso?.tom).toBe("atencao");
    expect(r.aviso?.titulo).toContain("OLD-1");
  });
  it("sem nenhuma bateria cadastrada devolve null sem aviso", () => {
    expect(resolverProduto("", null, [])).toEqual({ produtoId: null, aviso: null });
  });
});

describe("mensagemErroSegura", () => {
  it("não expõe o detalhe técnico na mensagem da tela", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const m = mensagemErroSegura("teste", new Error('relation "public.segredo" does not exist'));
    expect(m).not.toMatch(/relation|public|segredo/);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
