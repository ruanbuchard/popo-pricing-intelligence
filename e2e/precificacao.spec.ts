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
    await page.getByRole("form", { name: "Parâmetros da análise" }).getByLabel("Data de referência").fill(DATA);
    await page.getByRole("button", { name: "Analisar", exact: true }).click();
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    await expect(cards).toContainText("R$ 500,00");
    await expect(cards).toContainText("R$ 588,24");
    await expect(cards).toContainText("R$ 72,50");
    await expect(page.getByText("Situação do preço atual: Contribuição insuficiente para cobrir o rateio estimado")).toBeVisible();
    await expect(page.locator("dt", { hasText: "Reajuste necessário para atingir o preço-alvo" }).locator("xpath=following-sibling::dd[1]")).toContainText("17,65%");
    // UX-3: nomenclatura padronizada ("Limite de cobertura dos custos variáveis" passou a "Preço de cobertura").
    await expect(cards.getByText("Preço de cobertura", { exact: true })).toBeVisible();
    await expect(cards).toContainText("R$ 414,21");
    await expect(page.getByText("Preço mínimo praticável")).toHaveCount(0);

    await page.getByRole("form", { name: "Parâmetros da análise" }).getByLabel("Base de custo").selectOption("reposicao");
    await page.getByRole("button", { name: "Analisar", exact: true }).click();
    await expect(cards).toContainText("R$ 613,45");

    await page.getByRole("form", { name: "Parâmetros da análise" }).getByLabel("Modalidade de recebimento").selectOption("PIX");
    await page.getByRole("button", { name: "Analisar", exact: true }).click();
    // UX-3: parâmetros ficam em seção expansível.
    await page.getByText("Premissas e parâmetros usados").click();
    await expect(page.getByText("Taxa de recebimento (PIX) (G)")).toBeVisible();

    await page.getByText("Entenda o cálculo (memória de cálculo)").click();
    await expect(page.getByRole("cell", { name: "Palvo = C / MD" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "MO = MC − F × Ptab" })).toBeVisible();
  });

  test("precificação por modalidade de recebimento: mesmo custo, preços por taxa", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=${DATA}&base=aquisicao`);
    await expect(page.getByRole("heading", { name: "Precificação por modalidade de recebimento" })).toBeVisible();
    // UX-3: as três referências passaram para a régua de preços.
    await expect(page.getByRole("heading", { name: "Onde está o preço atual" })).toBeVisible();
    const tabela = page.getByRole("table", { name: "Precificação por modalidade de recebimento" });
    // Valores de referência da especificação de 14/12/2026 (limite, equilíbrio operacional, preço-alvo).
    const esperado: Array<[RegExp, string, string, string]> = [
      [/^PIX/, "R$ 402,30", "R$ 486,12", "R$ 564,52"],
      [/d[eé]bito/i, "R$ 407,93", "R$ 494,36", "R$ 575,66"],
      [/à vista|a vista/i, "R$ 414,21", "R$ 503,60", "R$ 588,24"],
      [/3x/, "R$ 421,69", "R$ 514,71", "R$ 603,45"],
      [/6x/, "R$ 432,10", "R$ 530,31", "R$ 625,00"],
      [/10x/, "R$ 448,72", "R$ 555,56", "R$ 660,38"],
    ];
    for (const [nome, pec, peo, alvo] of esperado) {
      const linha = tabela.getByRole("row", { name: nome });
      await expect(linha).toContainText(pec);
      await expect(linha).toContainText(peo);
      await expect(linha).toContainText(alvo);
    }
    await expect(page.getByText("custo de aquisição (R$ 350,00)", { exact: false })).toBeVisible();
    // A diferença percentual sobre o preço-alvo saiu da tela principal (está na memória).
    await expect(page.locator("dt", { hasText: /^Diferença percentual sobre o preço-alvo/ })).toHaveCount(0);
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

  test("simulador financeiro: atalhos de 7% e 10%, redução da contribuição e pagamentos", async ({ page }) => {
    await page.goto(`/inteligencia/simulador?produto=${VOL60}&data=${DATA}`);
    await expect(page.getByRole("heading", { name: "Simulador financeiro", level: 1 })).toBeVisible();
    const resultado = page.getByRole("region", { name: "Resultado da simulação" });
    await expect(resultado).toContainText("R$ 500,00");
    await page.getByRole("link", { name: "7%" }).click();
    await expect(resultado).toContainText("R$ 465,00");
    await page.getByRole("link", { name: "10%" }).click();
    await expect(resultado).toContainText("R$ 450,00");
    await expect(resultado).toContainText("R$ 42,25");
    await expect(page.getByText("Um desconto de 10% no preço reduz a margem de contribuição unitária em reais em 58,28%")).toBeVisible();
    const pagamentos = page.getByRole("table", { name: "Comparação de taxas de recebimento com o mesmo preço" });
    await expect(pagamentos.getByRole("row", { name: /PIX/ })).toContainText("+R$ 11,25");
    await expect(page.getByRole("heading", { name: "Impacto do desconto" })).toBeVisible();
    await expect(page.getByText("Análise de precificação: preço por modalidade para a mesma meta")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Análise de preço uniforme: mesmo preço em todas as modalidades" })).toBeVisible();
    // Preço uniforme: o preço final é o mesmo (R$ 450,00) em todas as modalidades.
    await expect(pagamentos.getByRole("row", { name: /10x/ })).toContainText("R$ 450,00");
    // Realinhamento: sem bateria usada nem autorização de venda no fluxo principal.
    await expect(page.getByText(/Bateria usada|fora da política|Vendedor pode/i).filter({ visible: true })).toHaveCount(0);
  });

  test("simulador: preço negociado vira desconto equivalente", async ({ page }) => {
    await page.goto(`/inteligencia/simulador?produto=${VOL60}&data=${DATA}`);
    await page.getByLabel("Ou preço simulado (R$)").fill("477,77");
    await page.getByRole("button", { name: "Simular" }).click();
    await expect(page.getByRole("region", { name: "Resultado da simulação" })).toContainText("R$ 477,77");
    await expect(page.getByText("a partir do preço simulado")).toBeVisible();
  });
});

test.describe("Vendedor (fora do foco do MVP; restrições preservadas)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "vendedor@popo.local");
  });

  test("consulta comercial preservada (funcionalidade futura): sem dados financeiros no HTML", async ({ page }) => {
    await page.goto("/inteligencia/simulador");
    await expect(page.getByRole("heading", { name: "Consulta de preço" })).toBeVisible();
    await expect(page.getByText("Funcionalidade futura, fora do foco atual do MVP")).toBeVisible();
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
