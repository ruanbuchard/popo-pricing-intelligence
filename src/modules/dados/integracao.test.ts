/**
 * REV-04 e RLS: testes de integração contra o Supabase LOCAL (supabase start)
 * com a carga de demonstração (scripts/carregar-demo-local.sh).
 * Só rodam quando POPO_INTEGRACAO_URL e POPO_INTEGRACAO_CHAVE estão definidas
 * (job "integracao" do CI ou `npm run test:integracao`). Nunca apontam para
 * homologação ou produção: a URL precisa ser local.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { calcularPrecos, simularBateriaUsada, simularDesconto } from "@/modules/pricing-engine";
import { carregarParametrosProduto } from "./parametros";
import { paraDado, selecionarComTexto } from "./numerico";

const URL_LOCAL = process.env.POPO_INTEGRACAO_URL ?? "";
const CHAVE = process.env.POPO_INTEGRACAO_CHAVE ?? "";
const ativo = URL_LOCAL !== "" && CHAVE !== "";
if (ativo && !/^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_LOCAL)) {
  throw new Error("Testes de integração só rodam contra o Supabase local.");
}

const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const DATA = "2026-12-13";

async function entrar(email: string): Promise<SupabaseClient> {
  const c = createClient(URL_LOCAL, CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: "demo-local-123" });
  if (error) throw new Error(`Login de ${email} falhou: ${error.message}`);
  return c;
}

describe.skipIf(!ativo)("integração com o Supabase local", () => {
  let gestor: SupabaseClient;
  let vendedor: SupabaseClient;
  let inativo: SupabaseClient;
  beforeAll(async () => {
    [gestor, vendedor, inativo] = await Promise.all([entrar("gestor@popo.local"), entrar("vendedor@popo.local"), entrar("inativo@popo.local")]);
  });

  it("REV-04: valores no limite de precisão voltam idênticos como texto", async () => {
    const sufixo = Date.now().toString(36).toUpperCase().slice(-8);
    const { data: f, error: ef } = await gestor.from("fornecedores").insert({ codigo: `T${sufixo}`, nome: "Fornecedor de teste (ficticio)" }).select("id").single();
    expect(ef).toBeNull();
    const { data: p, error: ep } = await gestor
      .from("produtos")
      .insert({ codigo: `T${sufixo}`, marca: "Teste", modelo: "Limite", categoria: "automotiva", capacidade_ah: "60.0", fornecedor_id: f!.id })
      .select("id")
      .single();
    expect(ep).toBeNull();
    const extremo = "9999999999.9999";
    const { error: ec } = await gestor.from("custos_aquisicao").insert({
      produto_id: p!.id, fornecedor_id: f!.id, vigencia_inicio: "2026-01-01", custo_unitario: extremo,
      status_dado: "ficticia", origem: "teste de integração", data_referencia: "2026-01-01", responsavel: "CI",
    });
    expect(ec).toBeNull();

    const { data: texto } = await gestor.from("custos_aquisicao").select(selecionarComTexto(["custo_unitario"], ["status_dado"])).eq("produto_id", p!.id).single();
    const linha = texto as unknown as { custo_unitario: unknown; status_dado: unknown };
    expect(linha.custo_unitario).toBe(extremo);
    const r = paraDado(linha.custo_unitario, linha.status_dado, "Custo");
    expect(r.ok && r.dado.valor).toBe(extremo);

    // Sem o cast, o cliente devolve number: a camada recusa em vez de converter.
    const { data: semCast } = await gestor.from("custos_aquisicao").select("custo_unitario,status_dado").eq("produto_id", p!.id).single();
    expect(typeof (semCast as { custo_unitario: unknown }).custo_unitario).toBe("number");
    expect(paraDado((semCast as { custo_unitario: unknown }).custo_unitario, "ficticia", "Custo").ok).toBe(false);
  });

  it("REV-04: percentual com 6 casas volta exato", async () => {
    const { data } = await gestor.from("condicoes_pagamento").select(selecionarComTexto(["taxa_efetiva"], ["codigo"])).eq("codigo", "DEBITO").is("vigencia_fim", null).single();
    expect((data as unknown as { taxa_efetiva: string }).taxa_efetiva).toBe("0.012000");
  });

  it("dados do banco viram entradas válidas do motor (bateria 60 Ah de referência)", async () => {
    const par = await carregarParametrosProduto(gestor, VOL60, DATA);
    expect(par.custoAquisicao).toEqual({ valor: "350.0000", status: "ficticia" });
    expect(par.custoReposicao.valor).toBe("365.0000");
    expect(par.precoTabela.valor).toBe("500.0000");
    // REV-01: 30.000 / 200.000 = 15%, sempre estimado.
    expect(par.entradasPreco.despesasFixasRateadas).toMatchObject({ valor: "0.15" });
    expect(["estimada", "ficticia"]).toContain(par.entradasPreco.despesasFixasRateadas!.status);
    expect(par.entradasPreco.despesasFixasRateadas!.status).not.toBe("confirmada");

    const precos = calcularPrecos(par.entradasPreco);
    expect(precos.erros).toEqual([]);
    expect(precos.precoEquilibrioContribuicao).not.toBeNull();
    expect(precos.usoEmpresarial).toBe("somente_simulacao");

    // Desconto e bateria usada com os parâmetros persistidos (REV-06).
    const variavel = { valor: "0.135", status: "ficticia" as const };
    const desc = simularDesconto({
      precoTabela: par.precoTabela, desconto: "0.05", custo: par.entradasPreco.custo,
      percentualVariavel: variavel, percentualVariavelTabela: variavel, limiteVendedor: par.limiteVendedor,
    });
    expect(desc.precoMinimoVendedor!.toFixed(2)).toBe("475.00");
    expect(par.bateriaUsada.adicionalSemDevolucao.valor).toBe("70.0000");
    expect(par.bateriaUsada.beneficioLiquidoBateriaUsada.valor).toBe("70.0000");
    const usada = simularBateriaUsada({
      precoTabela: par.precoTabela, desconto: "0.10", custo: par.custoAquisicao, percentualVariavel: variavel,
      ...par.bateriaUsada, custoJaAbateBateriaUsada: false,
    });
    expect(usada.erros).toEqual([]);
    // O desconto não incide sobre o adicional (H-02): 500 × 0,9 + 70 = 520.
    expect(usada.semDevolucao!.receita.toFixed(2)).toBe("520.00");
  });

  it("produto com dados pendentes não vira zero", async () => {
    const { data } = await gestor.from("produtos").select("id").eq("codigo", "TEN-100").single();
    const par = await carregarParametrosProduto(gestor, (data as { id: string }).id, DATA);
    expect(par.custoAquisicao).toMatchObject({ valor: null, status: "pendente" });
    expect(par.precoTabela.valor).toBeNull();
    expect(calcularPrecos(par.entradasPreco).usoEmpresarial).toBe("bloqueado");
  });

  it("Vendedor não lê custos, despesas, margens nem auditoria por consulta direta", async () => {
    for (const tabela of ["custos_aquisicao", "custos_reposicao", "despesas_fixas", "despesas_variaveis", "tributos_venda", "politicas_preco", "regras_bateria_usada", "faturamento_previsto"]) {
      const { data } = await vendedor.from(tabela).select("id");
      expect(data ?? [], tabela).toEqual([]);
    }
    const { data: aud } = await vendedor.from("log_auditoria").select("id").in("tabela", ["custos_aquisicao", "politicas_preco"]);
    expect(aud ?? []).toEqual([]);
    const { error } = await vendedor.from("custos_aquisicao").insert({ produto_id: VOL60, vigencia_inicio: "2026-12-01", custo_unitario: "1", status_dado: "ficticia", origem: "x", data_referencia: "2026-12-01", responsavel: "x" });
    expect(error).not.toBeNull();
  });

  it("usuário inativo não lê cadastros", async () => {
    const { data } = await inativo.from("produtos").select("id");
    expect(data ?? []).toEqual([]);
  });
});
