import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/**
 * Fase 10: DRE gerencial projetada. Os valores esperados do cenário de
 * referência foram calculados à parte (200 mil, MC 25%, PE 120 mil, MS 40%).
 */
const REF = "d0000000-0000-0000-0010-00000000d001";
const MIX = "d0000000-0000-0000-0010-00000000d002";

test.describe("DRE gerencial (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("menu leva à DRE e a projeção de referência mostra os indicadores oficiais", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "DRE gerencial" }).click();
    await expect(page.getByRole("heading", { name: "DRE gerencial", level: 1 })).toBeVisible();
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    const visao = page.getByRole("region", { name: "Visão executiva" });
    await expect(visao).toContainText("R$ 200.000,00");
    await expect(visao).toContainText("R$ 50.000,00");
    await expect(visao).toContainText("R$ 20.000,00");
    await expect(visao).toContainText("R$ 120.000,00");
    await expect(visao).toContainText("40,00%");
    await expect(page.getByText("não é resultado realizado")).toBeVisible();
    const dre = page.getByRole("table", { name: "DRE gerencial projetada" });
    await expect(dre.getByRole("row", { name: /Lucro bruto projetado/ })).toContainText("R$ 61.000,00");
    await expect(dre).not.toContainText("Lucro líquido");
    // F10-R04: GAO = 50.000 ÷ 20.000.
    await expect(page.locator("#alavancagem")).toContainText("2,50×");
  });

  test("F10-R03: a DRE por composição fecha ao centavo", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${MIX}`);
    const dre = page.getByRole("table", { name: "DRE gerencial projetada" });
    await expect(dre.getByRole("row", { name: /Margem de contribuição/ }).first()).toContainText("R$ 29.564,95");
    await expect(dre.getByRole("row", { name: /Resultado operacional projetado/ })).toContainText("R$ -435,05");
    await expect(page.locator("#alavancagem")).toContainText("Não se aplica (prejuízo operacional)");
  });

  test("simulador: faturamento −10% sem alterar a projeção", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    await page.getByLabel("Faturamento (volume) (%)").fill("-10");
    await page.getByRole("button", { name: "Simular" }).click();
    const tabela = page.getByRole("table", { name: "Cenário inicial e cenário simulado" });
    await expect(tabela.getByRole("row", { name: /^Resultado operacional/ })).toContainText("R$ 15.000,00");
    await expect(page.getByLabel("Premissas da simulação")).toBeVisible();
    // A projeção original continua igual.
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    await expect(page.getByRole("region", { name: "Visão executiva" })).toContainText("R$ 20.000,00");
  });

  test("quantidade e faturamento juntos são recusados (dupla contagem)", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}&s_fat=10&s_qtd=10`);
    await expect(page.getByText("Simulação não calculada")).toBeVisible();
  });

  test("sensibilidade lista os cenários com premissas constantes", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    const t = page.getByRole("table", { name: "Resultado por cenário de sensibilidade" });
    await expect(t.getByRole("row", { name: /Faturamento −20%/ })).toContainText("R$ 10.000,00");
    await expect(t.getByRole("row", { name: /Despesas fixas \+10%/ })).toContainText("R$ 17.000,00");
    await expect(t).toContainText("Constantes:");
  });

  test("composição de vendas: margem de segurança negativa sinalizada", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${MIX}`);
    await expect(page.getByText("Margem de segurança negativa")).toBeVisible();
    await expect(page.getByRole("table", { name: "Composição prevista de vendas" })).toContainText("VOL-60");
  });

  test("F10-R05: evolução dos custos fica no Histórico de custos", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    await expect(page.getByRole("table", { name: "Histórico registrado de custos" })).toHaveCount(0);
    await page.goto("/cadastros/custos");
    const t = page.getByRole("table", { name: "Histórico registrado de custos" });
    await expect(t.getByRole("row", { name: /01\/01\/2027/ })).toContainText("R$ 355,00");
    await expect(t.getByRole("row", { name: /01\/01\/2027/ })).toContainText("1,43%");
  });

  test("analista de IA interpreta a DRE (provedor simulado)", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    const secao = page.getByRole("region", { name: "Analista de IA" });
    await secao.getByRole("button", { name: "Interpretar a DRE com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("RESPOSTA SIMULADA", { timeout: 20_000 });
  });
});

test("Vendedor não acessa a DRE gerencial", async ({ page }) => {
  await entrar(page, "vendedor@popo.local");
  await page.goto("/inteligencia/dre");
  await expect(page.getByRole("heading", { name: "Acesso restrito" })).toBeVisible();
  await expect(page.getByText("R$ 120.000,00")).toHaveCount(0);
});

test.describe("F10-R01: cadastro de projeções (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("cria, edita, duplica e arquiva uma projeção agregada", async ({ page }) => {
    const codigo = `E2E-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    await page.goto("/inteligencia/dre?nova=consolidado#cadastro-projecoes");
    const form = page.getByRole("form", { name: "Nova projeção" });
    await form.getByLabel("Código").fill(codigo);
    await form.getByLabel("Mês de referência").fill("2031-05");
    await form.getByLabel("Nome do cenário").fill("Cenário criado no teste");
    for (const [rot, val] of [
      ["Receita bruta prevista (R$)", "100.000"], ["Descontos previstos (R$)", "0"], ["Tributos sobre vendas (R$)", "10.000"],
      ["Custo das mercadorias vendidas (CMV) (R$)", "60.000"], ["Despesas variáveis (R$)", "3.000"], ["Taxas de recebimento (R$)", "2.000"], ["Despesas fixas (R$)", "15.000"],
    ]) await form.getByLabel(rot!, { exact: true }).fill(val!);
    await form.getByLabel("Origem").fill("Teste automatizado");
    await form.getByLabel("Data de referência").fill("2031-04-30");
    await form.getByLabel("Responsável").fill("Gestor");
    await form.getByRole("button", { name: "Cadastrar projeção" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Projeção cadastrada." })).toBeVisible();
    // A DRE da projeção nova: MC = 100.000 − 10.000 − 60.000 − 3.000 − 2.000 = 25.000; RO = 10.000.
    await expect(page.getByRole("region", { name: "Visão executiva" })).toContainText("R$ 10.000,00");

    const lista = page.getByRole("table", { name: "Projeções cadastradas" });
    await lista.getByRole("link", { name: `Editar ${codigo}` }).click();
    const edicao = page.getByRole("form", { name: "Editar projeção" });
    await edicao.getByLabel("Despesas fixas (R$)", { exact: true }).fill("16.000");
    await edicao.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Projeção atualizada." })).toBeVisible();
    await expect(page.getByRole("region", { name: "Visão executiva" })).toContainText("R$ 9.000,00");

    await page.getByRole("table", { name: "Projeções cadastradas" }).getByRole("link", { name: `Duplicar ${codigo}` }).click();
    const dup = page.getByRole("form", { name: `Duplicar ${codigo}` });
    await dup.getByLabel("Código do novo cenário").fill(`${codigo}-B`);
    await dup.getByLabel("Nome do novo cenário").fill("Cenário duplicado");
    await dup.getByLabel("Mês de referência").fill("2031-06");
    await dup.getByRole("button", { name: "Duplicar cenário" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Cenário duplicado." })).toBeVisible();

    await page.getByRole("table", { name: "Projeções cadastradas" }).getByRole("button", { name: `Arquivar ${codigo}-B` }).click();
    await page.getByRole("table", { name: "Projeções cadastradas" }).getByRole("button", { name: `Confirmar arquivamento: Arquivar ${codigo}-B` }).click();
    await expect(page.getByRole("status").filter({ hasText: "Projeção arquivada." })).toBeVisible();
    await expect(page.getByRole("table", { name: "Projeções cadastradas" }).getByRole("row", { name: new RegExp(`${codigo}-B`) })).toContainText("Arquivada");
    await expect(page.getByLabel("Projeção")).not.toContainText(`${codigo}-B`);
  });

  test("composição com participações fora de 100% não grava nada", async ({ page }) => {
    await page.goto("/inteligencia/dre?nova=composicao#cadastro-projecoes");
    const form = page.getByRole("form", { name: "Nova projeção" });
    await form.getByLabel("Código").fill(`E2E-MX-${Date.now().toString(36).toUpperCase().slice(-4)}`);
    await form.getByLabel("Mês de referência").fill("2031-05");
    await form.getByLabel("Nome do cenário").fill("Composição inválida");
    await form.getByLabel(/^Quantidade de VOL-60/).fill("10");
    await form.getByLabel("PIX", { exact: true }).fill("70");
    await form.getByLabel("Origem").fill("Teste");
    await form.getByLabel("Data de referência").fill("2031-04-30");
    await form.getByLabel("Responsável").fill("Gestor");
    await form.getByRole("button", { name: "Cadastrar projeção" }).click();
    await expect(form.getByRole("alert").first()).toContainText("somam 70%");
  });
});
