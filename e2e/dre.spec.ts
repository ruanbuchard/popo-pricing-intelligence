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

  test("evolução dos custos mostra só registros cadastrados", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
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
