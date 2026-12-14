import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Fase 06: precificação, simulador comercial e visão do Vendedor (dados fictícios da carga local). */
const VOL60 = "d0000000-0000-0000-0000-00000000a003";
// Data anterior aos registros que os testes de cadastros criam (vigência a partir de hoje), para não depender da ordem.
const DATA = "2026-06-01";

test.describe("Gestor", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "admin@popo.local");
  });

  test("precificação: seleciona bateria, troca base e condição, abre a memória", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Precificação" }).click();
    await expect(page.getByRole("heading", { name: "Precificação", level: 1 })).toBeVisible();
    await page.getByLabel("Bateria", { exact: true }).selectOption(VOL60);
    await page.getByLabel("Data de referência").fill(DATA);
    await page.getByRole("button", { name: "Analisar" }).click();
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    await expect(cards).toContainText("R$ 500,00");
    await expect(cards).toContainText("R$ 588,24");
    await expect(cards).toContainText("R$ 72,50");
    await expect(page.getByText("Situação do preço atual: Contribuição insuficiente para cobrir o rateio estimado")).toBeVisible();

    await page.getByLabel("Base de custo").selectOption("reposicao");
    await page.getByRole("button", { name: "Analisar" }).click();
    await expect(cards).toContainText("R$ 613,45");

    await page.getByLabel("Condição de pagamento").selectOption("PIX");
    await page.getByRole("button", { name: "Analisar" }).click();
    await expect(page.getByText("Taxa da condição (PIX) (G)")).toBeVisible();

    await page.getByText("Entenda o cálculo (memória de cálculo)").click();
    await expect(page.getByRole("cell", { name: "Palvo = C / MD" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "MO = MC − F × Ptab" })).toBeVisible();
  });

  test("TEN-100: dados pendentes aparecem como faltantes, nunca como zero", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?data=${DATA}`);
    const ten = await page.getByLabel("Bateria", { exact: true }).locator("option", { hasText: "TEN-100" }).getAttribute("value");
    await page.goto(`/inteligencia/precificacao?produto=${ten}&data=${DATA}`);
    await expect(page.getByText("Situação do preço atual: Dados insuficientes")).toBeVisible();
    await expect(page.getByText("Informações faltantes")).toBeVisible();
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    await expect(cards).not.toContainText("R$ 0,00");
    await expect(cards).toContainText("—");
  });

  test("simulador: atalhos de 7% e 10%, sem devolução e comparação de pagamentos", async ({ page }) => {
    await page.goto(`/inteligencia/simulador?produto=${VOL60}&data=${DATA}`);
    const resultado = page.getByRole("region", { name: "Resultado da simulação" });
    await expect(resultado).toContainText("R$ 500,00");
    await page.getByRole("link", { name: "7%" }).click();
    await expect(resultado).toContainText("R$ 465,00");
    await expect(page.getByText("Desconto fora da política comercial")).toBeVisible();
    await page.getByRole("link", { name: "10%" }).click();
    await expect(resultado).toContainText("R$ 450,00");

    await page.getByLabel("Bateria usada").selectOption("nao");
    await page.getByRole("button", { name: "Simular" }).click();
    await expect(resultado).toContainText("R$ 520,00");
    await expect(page.getByText("Um desconto de 10% no preço reduz a margem de contribuição em 58,28%")).toBeVisible();
    const pagamentos = page.getByRole("table", { name: "Comparação de condições de pagamento" });
    await expect(pagamentos.getByRole("row", { name: /PIX/ })).toContainText("+R$ 11,25");
  });

  test("simulador: preço negociado vira desconto equivalente", async ({ page }) => {
    await page.goto(`/inteligencia/simulador?produto=${VOL60}&data=${DATA}`);
    await page.getByLabel("Ou preço negociado (R$)").fill("477,77");
    await page.getByRole("button", { name: "Simular" }).click();
    await expect(page.getByRole("region", { name: "Resultado da simulação" })).toContainText("R$ 477,77");
    await expect(page.getByText("a partir do preço negociado")).toBeVisible();
  });
});

test.describe("Vendedor", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "vendedor@popo.local");
  });

  test("consulta comercial: dentro e fora da política, sem dados financeiros no HTML", async ({ page }) => {
    await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Simulador comercial" }).click();
    await expect(page.getByRole("heading", { name: "Consulta de preço" })).toBeVisible();
    await page.getByLabel("Bateria", { exact: true }).selectOption(VOL60);
    await page.getByLabel("Desconto pretendido (%)").fill("5");
    await page.getByRole("button", { name: "Calcular" }).click();
    await expect(page.getByText("Dentro da política demonstrativa")).toBeVisible();
    await expect(page.getByRole("region", { name: "Resultado da consulta" })).toContainText("R$ 475,00");

    await page.getByLabel("Desconto pretendido (%)").fill("10");
    await page.getByLabel("Bateria usada").selectOption("nao");
    await page.getByRole("button", { name: "Calcular" }).click();
    await expect(page.getByText("Necessária autorização do gestor")).toBeVisible();
    await expect(page.getByRole("region", { name: "Resultado da consulta" })).toContainText("R$ 520,00");

    // Nada financeiro proibido no HTML entregue ao navegador (nem escondido).
    const html = await page.content();
    expect(html).not.toMatch(/350,00|365,00|Margem de contribuição|Custo de aquisição|Benefício|Resultado operacional|Markup/i);
  });

  test("precificação e cadastros financeiros ficam bloqueados", async ({ page }) => {
    await page.goto("/inteligencia/precificacao");
    await expect(page.getByRole("heading", { name: "Acesso restrito" })).toBeVisible();
    expect(await page.content()).not.toMatch(/R\$ 588,24|R\$ 350,00/);
  });

  test("tela do vendedor funciona no celular", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/inteligencia/simulador?produto=${VOL60}&desconto=7`);
    await expect(page.getByText("Necessária autorização do gestor")).toBeVisible();
  });
});
