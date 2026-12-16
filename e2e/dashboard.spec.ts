import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Fase 07: dashboard de inteligência financeira (carga fictícia local). */
// Data anterior aos registros que os testes de cadastros criam (vigência a partir de hoje).
const DATA = "2026-06-01";

test.describe("Dashboard (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("seis cards, quatro gráficos, ranking e central de riscos", async ({ page }) => {
    await page.goto(`/?data=${DATA}`);
    await expect(page.getByRole("heading", { name: "Dashboard de inteligência financeira", level: 1 })).toBeVisible();
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    await expect(cards.getByText("Produtos abaixo do equilíbrio operacional estimado").locator("..")).toContainText("5");
    await expect(cards.getByText("Margem de contribuição média simulada").locator("..")).toContainText("15,60%");
    await expect(cards.getByText("Reajuste médio necessário (abaixo do preço-alvo)").locator("..")).toContainText("15,80%");
    await expect(cards).toContainText("Média simples de 9 produto(s)");
    await expect(page.getByText("Os cards não são categorias exclusivas", { exact: false })).toBeVisible();
    // UX-2 (M-08): o gráfico de distribuição saiu; as mesmas situações exclusivas estão na Central de riscos.
    for (const t of ["Preço atual × preço-alvo", "Margem de contribuição por produto", "Impacto dos descontos"]) {
      await expect(page.getByRole("heading", { name: t })).toBeVisible();
    }
    await expect(page.getByText(/Dados insuficientes \(fora do gráfico\): .*TEN-100/)).toBeVisible();
    const ranking = page.getByRole("table", { name: "Ranking de atenção financeira" });
    await expect(ranking.locator("tbody tr").first()).toContainText("KRO-60E");
    await expect(page.getByRole("heading", { name: "Central de riscos e oportunidades" })).toBeVisible();
    await expect(page.getByText("Abaixo do equilíbrio operacional estimado (5)")).toBeVisible();
    // Limites financeiros: nada de lucro líquido, faturamento realizado ou DRE como indicador.
    await expect(page.getByRole("region", { name: "Indicadores principais" })).not.toContainText(/lucro líquido|faturamento realizado|DRE/i);
  });

  test("encerramento da Fase 07: premissas, cores, sem duplicidade nem bateria usada", async ({ page }) => {
    await page.goto(`/?data=${DATA}`);
    const premissas = page.getByRole("region", { name: "Premissas financeiras" });
    await expect(premissas).toContainText("01/06/2026");
    await expect(premissas.getByText("Despesas fixas atribuídas às baterias (mês)").locator("..")).toContainText("R$ 30.000,00");
    await expect(premissas.getByText("Faturamento previsto (mês)").locator("..")).toContainText("R$ 200.000,00");
    await expect(premissas.getByText("Rateio estimado das despesas fixas").locator("..")).toContainText("15,00%");
    await expect(premissas.getByText("Margem operacional desejada").locator("..")).toContainText("10,00%");
    // Verde só para quem atinge a meta: aqui nenhuma bateria atinge, então a legenda não tem verde.
    const legenda = page.getByRole("list", { name: "Legenda das cores" });
    await expect(legenda).toContainText("Contribuição positiva, abaixo da meta");
    await expect(legenda).not.toContainText("Atinge a meta");
    // Sem duplicidade de cards, sem "Próximas entregas" e sem bateria usada na qualidade dos dados.
    await expect(page.getByText("Próximas entregas")).toHaveCount(0);
    await expect(page.getByText("Baterias ativas", { exact: true })).toHaveCount(0);
    await page.getByText("Parâmetros e qualidade dos dados").click();
    const qualidade = page.getByRole("table").filter({ hasText: "Cadastro" });
    await expect(qualidade).toContainText("Custos de aquisição");
    await expect(qualidade).not.toContainText(/bateria usada/i);
  });

  test("data histórica sem parâmetros: premissas pendentes", async ({ page }) => {
    await page.goto("/?data=2025-06-01");
    const premissas = page.getByRole("region", { name: "Premissas financeiras" });
    await expect(premissas).toContainText("01/06/2025");
    await expect(premissas).not.toContainText("15,00%");
    await expect(premissas).toContainText("Pendente");
  });

  test("filtros: PIX e motocicleta mudam cards e ranking", async ({ page }) => {
    await page.goto(`/?data=${DATA}`);
    // UX-2 (M-05): o formulário fica em "Alterar filtros", na barra de contexto.
    await page.getByText("Alterar filtros").click();
    await page.getByRole("form", { name: "Filtros do dashboard" }).getByLabel("Modalidade de recebimento").selectOption("PIX");
    await page.getByRole("form", { name: "Filtros do dashboard" }).getByLabel("Categoria").selectOption("motocicleta");
    await page.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page.getByLabel("Contexto da análise")).toContainText("PIX");
    const ranking = page.getByRole("table", { name: "Ranking de atenção financeira" });
    await expect(ranking.locator("tbody tr")).toHaveCount(2);
    await expect(ranking).not.toContainText("VOL-60");
  });

  test("ordenação do ranking e atalho para a precificação com os filtros", async ({ page }) => {
    await page.goto(`/?data=${DATA}&base=reposicao`);
    await page.getByRole("link", { name: "Maior margem de contribuição" }).click();
    const ranking = page.getByRole("table", { name: "Ranking de atenção financeira" });
    await expect(ranking.locator("tbody tr").first()).toContainText("TEN-M5");
    // Indicador ausente vai para o fim: a última linha é sempre de dados insuficientes
    // (TEN-100 ou baterias criadas por outros testes, sem custo e preço).
    await expect(ranking.locator("tbody tr").last()).toContainText("Dados insuficientes");
    await ranking.getByRole("link", { name: "TEN-M5" }).click();
    await expect(page).toHaveURL(/inteligencia\/precificacao\?.*base=reposicao/);
    await expect(page.getByRole("heading", { name: "Precificação", level: 1 })).toBeVisible();
    await expect(page.getByRole("form", { name: "Parâmetros da análise" }).getByLabel("Base de custo")).toHaveValue("reposicao");
  });

  test("celular: a página não estoura a largura", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/?data=${DATA}`);
    await expect(page.getByRole("heading", { name: "Dashboard de inteligência financeira" })).toBeVisible();
    const larguras = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(larguras[0]).toBeLessThanOrEqual(larguras[1]! + 1);
  });
});

test("Vendedor: nenhum indicador financeiro no dashboard", async ({ page }) => {
  await entrar(page, "vendedor@popo.local");
  await page.goto(`/?data=${DATA}`);
  await expect(page.getByText("visíveis só para o Gestor e o Administrador", { exact: false })).toBeVisible();
  await expect(page.getByRole("region", { name: "Indicadores principais" })).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toMatch(/margemContribuicao|Ranking de atenção financeira|588,24/);
});
