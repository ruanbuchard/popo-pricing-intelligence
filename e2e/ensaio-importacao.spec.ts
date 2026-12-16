import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Decimal from "decimal.js";
import { carregarParametrosProduto } from "../src/modules/dados/parametros";
import { calcularPrecos } from "../src/modules/pricing-engine";
import { COLUNA_EXEMPLO, MODELOS } from "../src/modules/importacao/modelos";
import { gerarPlanilha } from "../src/modules/importacao/xlsx";
import { entrar, SENHA, sufixo } from "./apoio";

/**
 * Fase 12.4: ensaio completo de importação com dados FICTÍCIOS (ambiente local).
 *
 * Um único arquivo Excel com as 9 abas importáveis de uma empresa fictícia é
 * enviado aba por aba pela tela, na ordem dos relacionamentos. Depois o teste
 * concilia o banco com a planilha (registro a registro, valor a valor), confere
 * a auditoria e confirma que os dados importados alimentam o motor financeiro.
 * As vigências ficam num ano distante (2090 a 2099) para não tocar na base
 * demonstrativa. Com ENSAIO_SAIDA definido, o arquivo usado é salvo para o relatório.
 */
const SUPABASE_URL = process.env.E2E_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SUPABASE_CHAVE = process.env.E2E_SUPABASE_CHAVE ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SUPABASE_URL)) throw new Error("O ensaio de importação só roda contra o Supabase local.");

const s = sufixo();
const ANO = 2090 + Math.floor(Math.random() * 10);
const VIG = `01/01/${ANO}`;
const DATA = `${ANO}-03-01`;
const ORIGEM = { status_dado: "ficticia", origem: "Ensaio de implantação (fictício)", data_referencia: "16/12/2026", responsavel: "Ensaio técnico" };
const F1 = `ENSF1${s}`;
const F2 = `ENSF2${s}`;
const B = [`ENS45${s}`, `ENS60${s}`, `ENSM5${s}`];

// Planilha da empresa fictícia (valores digitados como uma pessoa digitaria).
const ABAS: Record<string, Record<string, string>[]> = {
  fornecedores: [
    { codigo: F1, nome: "Acumuladores Ensaio Ltda. (fictício)", contato: "compras@exemplo.invalid" },
    { codigo: F2, nome: "Distribuidora Ensaio S.A. (fictício)" },
  ],
  produtos: [
    { codigo: B[0], marca: "Ensaio", modelo: "45Ah", categoria: "automotiva", capacidade_ah: "45", tecnologia: "chumbo_acido", fornecedor_codigo: F1 },
    { codigo: B[1], marca: "Ensaio", modelo: "60Ah EFB", categoria: "automotiva", capacidade_ah: "60", tecnologia: "efb", fornecedor_codigo: F1 },
    { codigo: B[2], marca: "Ensaio", modelo: "5Ah Moto", categoria: "motocicleta", capacidade_ah: "5,5", tecnologia: "agm", fornecedor_codigo: F2 },
  ],
  custos_aquisicao: [
    { produto_codigo: B[0], fornecedor_codigo: F1, vigencia_inicio: VIG, custo_unitario: "289,9875", ...ORIGEM },
    { produto_codigo: B[1], fornecedor_codigo: F1, vigencia_inicio: VIG, valor_mercadoria: "350,00", frete: "8,00", seguro: "5,00", tributos_nao_recuperaveis: "2,00", desconto_fornecedor: "10,00", ...ORIGEM },
    { produto_codigo: B[2], fornecedor_codigo: F2, vigencia_inicio: VIG, custo_unitario: "118,40", ...ORIGEM },
  ],
  custos_reposicao: [
    { produto_codigo: B[0], fornecedor_codigo: F1, vigencia_inicio: VIG, custo_unitario: "301,50", ...ORIGEM },
    { produto_codigo: B[1], fornecedor_codigo: F1, vigencia_inicio: VIG, custo_unitario: "370,00", ...ORIGEM },
    { produto_codigo: B[2], fornecedor_codigo: F2, vigencia_inicio: VIG, custo_unitario: "124,90", ...ORIGEM },
  ],
  precos_tabela: [
    { produto_codigo: B[0], preco: "459,00", vigencia_inicio: VIG, ...ORIGEM },
    { produto_codigo: B[1], preco: "1.099,90", vigencia_inicio: VIG, ...ORIGEM },
    { produto_codigo: B[2], preco: "189,00", vigencia_inicio: VIG, ...ORIGEM },
  ],
  despesas_fixas: [
    { categoria: `Aluguel ensaio ${s}`, valor_mensal: "2.500,00", eh_financeira: "não", vigencia_inicio: VIG, ...ORIGEM },
    { categoria: `Juros ensaio ${s}`, valor_mensal: "750,00", eh_financeira: "sim", vigencia_inicio: VIG, ...ORIGEM },
  ],
  despesas_variaveis: [{ nome: `Comissão ensaio ${s}`, taxa: "2,5", vigencia_inicio: VIG, ...ORIGEM }],
  despesas_variaveis_unitarias: [{ nome: `Embalagem ensaio ${s}`, valor_unitario: "1,25", vigencia_inicio: VIG, ...ORIGEM }],
  tributos_venda: [{ nome: `Tributo ensaio ${s}`, taxa: "4,7525", vigencia_inicio: VIG, ...ORIGEM }],
};
const ORDEM = ["fornecedores", "produtos", "custos_aquisicao", "custos_reposicao", "precos_tabela", "despesas_fixas", "despesas_variaveis", "despesas_variaveis_unitarias", "tributos_venda"];

function planilha(abas: Record<string, Record<string, string>[]>): Buffer {
  return Buffer.from(
    gerarPlanilha(
      ORDEM.map((id) => {
        const m = MODELOS.find((x) => x.id === id)!;
        return { nome: m.aba, linhas: [[COLUNA_EXEMPLO, ...m.colunas.map((c) => c.rotulo)], ...abas[id]!.map((l) => ["", ...m.colunas.map((c) => l[c.chave] ?? "")])] };
      }),
    ),
  );
}

async function enviar(page: Page, modelo: string, nome: string, conteudo: Buffer) {
  await page.goto("/administracao/importacao");
  const form = page.getByRole("form", { name: "Validar arquivo de importação" });
  await form.getByLabel("1. Modelo").selectOption(modelo);
  await form.getByLabel(/2\. Arquivo/).setInputFiles({ name: nome, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: conteudo });
  await form.getByRole("button", { name: "Validar e ver prévia" }).click();
}

async function cliente(email: string): Promise<SupabaseClient> {
  const c = createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: SENHA });
  if (error) throw new Error(error.message);
  return c;
}

async function linhas(c: SupabaseClient, tabela: string, colunas: string, filtro: (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => PromiseLike<unknown>) {
  const { data, error } = (await filtro(c.from(tabela).select(colunas))) as { data: Record<string, unknown>[] | null; error: { message: string } | null };
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return data ?? [];
}

test.describe.configure({ mode: "serial" });

test("Ensaio de importação: 9 abas, conciliação com a planilha, auditoria e uso pelo motor financeiro", async ({ page }) => {
  test.setTimeout(240_000);
  const arquivo = planilha(ABAS);
  if (process.env.ENSAIO_SAIDA) writeFileSync(process.env.ENSAIO_SAIDA, arquivo);
  const nome = `ensaio-implantacao-${s}.xlsx`;
  await entrar(page, "gestor@popo.local");

  // 1. Cada aba: prévia sem gravação, confirmação explícita, gravação.
  const previa = page.getByRole("region", { name: "Prévia da importação" });
  for (const id of ORDEM) {
    const n = ABAS[id]!.length;
    await enviar(page, id, nome, arquivo);
    await expect(previa).toContainText("Prévia (não gravada)");
    await expect(previa).toContainText(`${n} novos`);
    await expect(previa).toContainText("0 com erro");
    const f = page.getByRole("form", { name: "Confirmar importação" });
    await f.getByRole("checkbox").check();
    await f.getByRole("button", { name: n === 1 ? "Gravar 1 registro" : `Gravar ${n} registros` }).click();
    await expect(previa).toContainText("Importação gravada");
  }

  // 2. Reenvio do mesmo arquivo é bloqueado (idempotência por arquivo e modelo).
  await enviar(page, "precos_tabela", nome, arquivo);
  await expect(page.getByRole("form", { name: "Validar arquivo de importação" }).getByRole("alert")).toContainText("já foi importado");

  // 3. Arquivo novo com os mesmos registros: tudo "existente", nada a gravar.
  await enviar(page, "fornecedores", `ensaio-repetido-${s}.xlsx`, planilha({ ...ABAS, fornecedores: [...ABAS.fornecedores!, { codigo: `ENSF3${s}`, nome: "Novo fictício" }] }));
  await expect(previa).toContainText("1 novos");
  await expect(previa).toContainText("2 já existentes");
  await previa.getByRole("button", { name: "Descartar prévia" }).click();

  // 4. Conciliação banco × planilha.
  const g = await cliente("gestor@popo.local");
  const forn = await linhas(g, "fornecedores", "id,codigo,nome,contato", (q) => q.in("codigo", [F1, F2]).order("codigo"));
  expect(forn.map((f) => [f.codigo, f.nome, f.contato])).toEqual([
    [F1, "Acumuladores Ensaio Ltda. (fictício)", "compras@exemplo.invalid"],
    [F2, "Distribuidora Ensaio S.A. (fictício)", null],
  ]);
  const idForn = new Map(forn.map((f) => [f.codigo, f.id]));
  const prods = await linhas(g, "produtos", "id,codigo,categoria,tecnologia,fornecedor_id,capacidade_ah:capacidade_ah::text", (q) => q.in("codigo", B).order("codigo"));
  expect(prods).toHaveLength(3);
  const prod = new Map(prods.map((p) => [String(p.codigo), p]));
  expect(prod.get(B[0])!.fornecedor_id).toBe(idForn.get(F1));
  expect(prod.get(B[2])!.fornecedor_id).toBe(idForn.get(F2));
  expect(prod.get(B[2])!.capacidade_ah).toBe("5.5");
  expect(prod.get(B[1])!.tecnologia).toBe("efb");
  const idProd = (c: string) => String(prod.get(c)!.id);
  const ids = B.map(idProd);

  const porProduto = async (tabela: string, coluna: string) =>
    new Map((await linhas(g, tabela, `produto_id,v:${coluna}::text,vigencia_inicio,status_dado`, (q) => q.in("produto_id", ids))).map((r) => [String(r.produto_id), r]));
  const aq = await porProduto("custos_aquisicao", "custo_unitario");
  expect(B.map((b) => aq.get(idProd(b))!.v)).toEqual(["289.9875", "355.0000", "118.4000"]);
  expect([...aq.values()].every((r) => r.vigencia_inicio === `${ANO}-01-01` && r.status_dado === "ficticia")).toBe(true);
  const comp = await linhas(g, "custos_aquisicao", "valor_mercadoria:valor_mercadoria::text,frete:frete::text,desconto_fornecedor:desconto_fornecedor::text", (q) => q.eq("produto_id", idProd(B[1]!)));
  expect(comp[0]).toEqual({ valor_mercadoria: "350.0000", frete: "8.0000", desconto_fornecedor: "10.0000" });
  const rep = await porProduto("custos_reposicao", "custo_unitario");
  expect(B.map((b) => rep.get(idProd(b))!.v)).toEqual(["301.5000", "370.0000", "124.9000"]);
  const pre = await porProduto("precos_tabela", "preco");
  expect(B.map((b) => pre.get(idProd(b))!.v)).toEqual(["459.0000", "1099.9000", "189.0000"]);

  const fixas = await linhas(g, "despesas_fixas", "categoria,v:valor_mensal::text,eh_financeira", (q) => q.like("categoria", `%ensaio ${s}`).order("categoria"));
  expect(fixas).toEqual([
    { categoria: `Aluguel ensaio ${s}`, v: "2500.0000", eh_financeira: false },
    { categoria: `Juros ensaio ${s}`, v: "750.0000", eh_financeira: true },
  ]);
  expect((await linhas(g, "despesas_variaveis", "v:taxa::text", (q) => q.eq("nome", `Comissão ensaio ${s}`)))[0]!.v).toBe("0.025000");
  expect((await linhas(g, "despesas_variaveis_unitarias", "v:valor_unitario::text", (q) => q.eq("nome", `Embalagem ensaio ${s}`)))[0]!.v).toBe("1.2500");
  expect((await linhas(g, "tributos_venda", "v:taxa::text", (q) => q.eq("nome", `Tributo ensaio ${s}`)))[0]!.v).toBe("0.047525");

  // 5. Registro de cada importação (uma por aba, confirmada) e auditoria das gravações.
  const imps = await linhas(g, "importacoes", "modelo,status,novos,erros,total_linhas", (q) => q.eq("nome_arquivo", nome).eq("status", "confirmada"));
  expect(imps.map((i) => i.modelo).sort()).toEqual([...ORDEM].sort());
  for (const i of imps) expect([i.novos, i.erros, i.total_linhas]).toEqual([ABAS[String(i.modelo)]!.length, 0, ABAS[String(i.modelo)]!.length]);
  const admin = await cliente("admin@popo.local");
  const audProd = await linhas(admin, "log_auditoria", "tabela", (q) => q.in("registro_id", ids).eq("acao", "INSERT").eq("tabela", "produtos"));
  expect(audProd).toHaveLength(3);
  const audFilhos = await linhas(admin, "log_auditoria", "tabela", (q) => q.in("dados_novos->>produto_id", ids).eq("acao", "INSERT"));
  const porTabela = audFilhos.reduce<Record<string, number>>((m, a) => ({ ...m, [String(a.tabela)]: (m[String(a.tabela)] ?? 0) + 1 }), {});
  expect(porTabela).toEqual({ custos_aquisicao: 3, custos_reposicao: 3, precos_tabela: 3 });

  // 6. Os dados importados alimentam o motor: preço-alvo do B[1] com os parâmetros vigentes no ano do ensaio.
  const p = await carregarParametrosProduto(g, idProd(B[1]!), DATA);
  expect(new Decimal(p.custoAquisicao.valor!).toFixed(2)).toBe("355.00");
  expect(new Decimal(p.custoReposicao.valor!).toFixed(2)).toBe("370.00");
  expect(new Decimal(p.precoTabela.valor!).toFixed(2)).toBe("1099.90");
  const soma = async (tabela: string, coluna: string) =>
    (await linhas(g, tabela, `v:${coluna}::text`, (q) => q.lte("vigencia_inicio", DATA).or(`vigencia_fim.is.null,vigencia_fim.gte.${DATA}`))).reduce((t, r) => t.plus(String(r.v)), new Decimal(0));
  const e = p.entradasPreco;
  expect(new Decimal(e.tributos.valor!).eq(await soma("tributos_venda", "taxa"))).toBe(true);
  expect(new Decimal(e.despesasVariaveis.valor!).eq(await soma("despesas_variaveis", "taxa"))).toBe(true);
  expect(new Decimal(e.custo.valor!).eq(new Decimal(355).plus(await soma("despesas_variaveis_unitarias", "valor_unitario")))).toBe(true);
  const r = calcularPrecos(e);
  const divisor = new Decimal(1).minus(e.tributos.valor!).minus(e.despesasVariaveis.valor!).minus(e.condicaoPagamento.valor!).minus(e.despesasFixasRateadas!.valor!).minus(e.margemDesejada!.valor!);
  expect(r.precoAlvo!.toFixed(6)).toBe(new Decimal(e.custo.valor!).div(divisor).toFixed(6));
  // Dado fictício nunca vira preço definitivo.
  expect(r.situacao).not.toBe("definitivo");

  // 7. Fim do ensaio: os cadastros do ensaio são INATIVADOS (nunca excluídos), para não
  // aparecerem nas telas e nos testes seguintes. O histórico e a auditoria ficam.
  for (const [tabela, codigos] of [["produtos", B], ["fornecedores", [F1, F2]]] as const) {
    const { error } = await g.from(tabela).update({ ativo: false }).in("codigo", [...codigos]);
    if (error) throw new Error(error.message);
  }
  expect((await linhas(g, "produtos", "ativo", (q) => q.in("codigo", B))).every((x) => x.ativo === false)).toBe(true);
});
