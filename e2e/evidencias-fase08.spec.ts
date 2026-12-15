import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/**
 * Capturas da Fase 08 (ambiente LOCAL, dados fictícios, provedor SIMULADO).
 * As respostas aparecem marcadas como "Resposta simulada": servem para mostrar a
 * interface, não a qualidade do modelo. Só roda com E2E_EVIDENCIAS_F08=pasta.
 */
const pasta = process.env.E2E_EVIDENCIAS_F08;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F08 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const D = "data=2026-12-14";
const VOL60 = "d0000000-0000-0000-0000-00000000a003";

test("capturas da Fase 08", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "gestor@popo.local");
  await page.goto(`/?${D}`);
  const secao = page.getByRole("region", { name: "Analista de IA" });
  await secao.scrollIntoViewIfNeeded();
  await secao.screenshot({ path: `${pasta}/01-dashboard-botao-analisar.png` });
  await secao.getByRole("button", { name: "Analisar com IA" }).click();
  await expect(page.getByLabel("Análise gerada por IA")).toBeVisible({ timeout: 20_000 });
  await secao.screenshot({ path: `${pasta}/02-dashboard-resposta-simulada.png` });

  await page.goto(`/inteligencia/precificacao?produto=${VOL60}&${D}`);
  const p = page.getByRole("region", { name: "Analista de IA" });
  await p.scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${pasta}/03-precificacao-botao.png` });

  await page.goto(`/inteligencia/simulador?produto=${VOL60}&${D}&desconto=10`);
  const s = page.getByRole("region", { name: "Analista de IA" });
  await s.scrollIntoViewIfNeeded();
  await s.screenshot({ path: `${pasta}/04-simulador-botao.png` });

  await page.goto("/inteligencia/analista-ia");
  await page.screenshot({ path: `${pasta}/05-tela-analista.png`, fullPage: true });
  await page.getByRole("button", { name: "Analise a situação financeira do meu catálogo." }).click();
  await expect(page.getByLabel("Análise gerada por IA")).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: `${pasta}/06-tela-analista-resposta-simulada.png`, fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/inteligencia/analista-ia");
  await page.screenshot({ path: `${pasta}/07-celular.png`, fullPage: false });
});
