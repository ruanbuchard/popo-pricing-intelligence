import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** UX-3: precificação orientada à decisão, régua de preços e composição (dados fictícios locais). */
const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const DATA = "2026-06-01";

test.describe("Precificação UX-3 (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("VOL-60: respostas da decisão com déficit de R$ 2,50 e reajuste de R$ 3,60 até o equilíbrio", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}`);
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    for (const [titulo, valor] of [
      ["Quanto custa adquirir", "R$ 350,00"],
      ["Quanto custa vender", "R$ 152,50"],
      ["Preço atual (tabela)", "R$ 500,00"],
      ["Resultado operacional estimado por unidade", "R$ -2,50"],
      ["Preço de cobertura", "R$ 414,21"],
      ["Equilíbrio operacional estimado", "R$ 503,60"],
      ["Preço-alvo", "R$ 588,24"],
      ["Reajuste necessário para atingir a meta", "17,65%"],
    ] as const) {
      await expect(cards.getByText(titulo, { exact: false }).first().locator("..")).toContainText(valor);
    }
    await expect(cards).toContainText("R$ 3,60 acima do preço atual");
    await expect(cards).toContainText("O déficit atual é de R$ 2,50");
  });

  test("régua: preço atual em situação crítica, referências e distâncias", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}`);
    await expect(page.getByText("Preço atual R$ 500,00 · Situação crítica")).toBeVisible();
    const lista = page.getByRole("list", { name: "Valores da régua, do menor para o maior" });
    await expect(lista.locator("li")).toHaveCount(4);
    await expect(lista.locator("li").first()).toContainText("Preço de cobertura");
    await expect(lista).toContainText("R$ 88,24 acima do preço atual");
    await expect(page.getByRole("img", { name: /Régua de preços/ })).toBeVisible();
  });

  test("composição do preço soma o preço e confere com o motor", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}`);
    const tabela = page.getByRole("table", { name: "Composição do preço atual" });
    await expect(tabela.getByRole("row", { name: /Custo da bateria/ })).toContainText("R$ 350,00");
    await expect(tabela.getByRole("row", { name: /Rateio estimado/ })).toContainText("R$ 75,00");
    await expect(tabela.getByRole("row", { name: /Resultado operacional/ })).toContainText("R$ -2,50");
    await expect(page.getByText("O resultado confere com o calculado pelo motor financeiro.")).toBeVisible();
  });

  test("TEN-100: régua e composição sem conclusão, nada vira zero", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?data=${DATA}`);
    const ten = await page.getByLabel("Bateria", { exact: true }).locator("option", { hasText: "TEN-100" }).getAttribute("value");
    await page.goto(`/inteligencia/precificacao?produto=${ten}&data=${DATA}`);
    await expect(page.getByText("Régua indisponível")).toBeVisible();
    await expect(page.getByText("Composição indisponível")).toBeVisible();
    await expect(page.getByRole("region", { name: "Indicadores principais" })).not.toContainText("R$ 0,00");
  });

  test("detalhes técnicos ficam recolhidos e acessíveis", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}`);
    const markupLinha = page.locator("dt", { hasText: "Markup multiplicador" });
    await expect(markupLinha).toBeHidden();
    await page.getByText("Comparação no preço atual e no preço-alvo").click();
    await expect(markupLinha).toBeVisible();
    await expect(page.getByText(/um centavo acima do que aparece na memória/)).toBeVisible();
  });

  test("celular: sem rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}`);
    await expect(page.getByText("Onde está o preço atual")).toBeVisible();
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(sw).toBeLessThanOrEqual(iw + 1);
  });
});

test.describe("Dashboard UX-3 (ajustes)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("visão executiva não abre projeção de outro mês sozinha", async ({ page }) => {
    await page.goto("/?aba=executiva");
    // Os dados fictícios só têm projeções de 2027: fora desse ano, nada é aberto sozinho;
    // em 2027, abre exatamente a projeção do mês corrente.
    const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const mes = `${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
    if (agora.getFullYear() !== 2027) {
      await expect(page.getByRole("heading", { name: `Sem projeção para ${mes}` })).toBeVisible();
      await expect(page.getByRole("region", { name: "Indicadores da projeção" })).toHaveCount(0);
      await expect(page.getByLabel("Projeção de resultado")).toHaveValue("");
    } else {
      await expect(page.getByText(new RegExp(`projeção para ${mes}: não é resultado realizado`))).toBeVisible();
    }
  });

  test("DRE com projeção inexistente: aviso e escolha consciente, sem troca", async ({ page }) => {
    await page.goto("/inteligencia/dre?projecao=00000000-0000-0000-0000-000000000000");
    await expect(page.getByText("Projeção do endereço não encontrada")).toBeVisible();
    await expect(page.getByRole("region", { name: "Visão executiva" })).toHaveCount(0);
    await page.goto("/inteligencia/rentabilidade?projecao=00000000-0000-0000-0000-000000000000");
    await expect(page.getByText("Projeção do endereço não encontrada")).toBeVisible();
    await expect(page.getByRole("region", { name: "Indicadores de rentabilidade" })).toHaveCount(0);
  });

  test("Central de riscos: resumos visíveis e listas recolhidas", async ({ page }) => {
    await page.goto("/?aba=custos&data=2026-06-01");
    await expect(page.getByText("Abaixo do equilíbrio operacional estimado (5)")).toBeVisible();
    const kro = page.getByRole("link", { name: "KRO-60E", exact: true });
    await expect(kro.first()).toBeVisible(); // no ranking
    await page.getByText("Abaixo do equilíbrio operacional estimado (5)").click();
    await expect(page.getByRole("link", { name: "Ver no ranking" }).first()).toBeVisible();
  });
});
