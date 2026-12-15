import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Capturas da Fase 07 (ambiente LOCAL, dados fictícios). Só roda com E2E_EVIDENCIAS_F07=pasta. */
const pasta = process.env.E2E_EVIDENCIAS_F07;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F07 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const D = "data=2026-12-14";

async function abrir(page: import("@playwright/test").Page, rota: string) {
  await page.goto(rota);
  await expect(page.locator("header")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
}
async function secao(page: import("@playwright/test").Page, titulo: string, nome: string) {
  const alvo = page.getByRole("heading", { name: titulo }).locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]");
  await alvo.scrollIntoViewIfNeeded();
  await alvo.screenshot({ path: `${pasta}/${nome}.png` });
}

test("capturas da Fase 07", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "gestor@popo.local");
  await abrir(page, `/?${D}`);
  await page.screenshot({ path: `${pasta}/01-dashboard-completo.png`, fullPage: true });
  await page.getByRole("region", { name: "Indicadores principais" }).screenshot({ path: `${pasta}/02-cards.png` });
  await secao(page, "Preço atual × preço-alvo", "03-grafico-preco-alvo");
  await secao(page, "Margem de contribuição por produto", "04-grafico-margem");
  await secao(page, "Impacto dos descontos", "05-grafico-descontos");
  await secao(page, "Distribuição da situação financeira", "06-grafico-distribuicao");
  await secao(page, "Ranking de atenção financeira", "07-ranking-risco");
  await secao(page, "Central de riscos e oportunidades", "08-central-riscos");
  // Encerramento da Fase 07: premissas, seção expansível e resultado para a IA.
  await page.getByRole("region", { name: "Premissas financeiras" }).screenshot({ path: `${pasta}/14-premissas-financeiras.png` });
  await page.getByText("Parâmetros e qualidade dos dados").click();
  await page.getByText("Parâmetros e qualidade dos dados").locator("..").screenshot({ path: `${pasta}/15-parametros-e-qualidade.png` });
  await page.getByText("Detalhe técnico: resultado estruturado", { exact: false }).click();
  await page.getByText("Detalhe técnico: resultado estruturado", { exact: false }).locator("..").screenshot({ path: `${pasta}/16-resultado-estruturado-ia.png` });
  await abrir(page, `/?data=2025-06-01`);
  await page.getByRole("region", { name: "Premissas financeiras" }).screenshot({ path: `${pasta}/17-premissas-data-historica.png` });
  await abrir(page, `/?${D}&ordem=reajuste`);
  await secao(page, "Ranking de atenção financeira", "09-ranking-reajuste");
  await abrir(page, `/?${D}&condicao=PIX&base=reposicao&categoria=motocicleta`);
  await page.screenshot({ path: `${pasta}/10-filtros-pix-reposicao-moto.png`, fullPage: false });
  await abrir(page, `/?${D}&condicao=CREDITO-10X`);
  await page.getByRole("region", { name: "Indicadores principais" }).screenshot({ path: `${pasta}/11-cards-credito-10x.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page, `/?${D}`);
  await page.screenshot({ path: `${pasta}/12-celular.png`, fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Sair" }).click();
  await entrar(page, "vendedor@popo.local");
  await abrir(page, `/?${D}`);
  await page.screenshot({ path: `${pasta}/13-vendedor-sem-indicadores.png`, fullPage: false });
});
