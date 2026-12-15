import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/**
 * Fase 08: analista de IA na interface, com o provedor SIMULADO (AI_PROVEDOR=mock,
 * só em development). Nenhuma chamada à OpenAI. A resposta aparece marcada como simulada.
 */
const D = "data=2026-12-14";
const VOL60 = "d0000000-0000-0000-0000-00000000a003";

test.describe("Analista de IA (Gestor, provedor simulado)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("dashboard: só analisa quando o gestor pede e identifica a resposta", async ({ page }) => {
    await page.goto(`/?${D}`);
    const secao = page.getByRole("region", { name: "Analista de IA" });
    await expect(secao.getByRole("button", { name: "Analisar com IA" })).toBeEnabled();
    // Nada é gerado automaticamente ao abrir a página.
    await expect(page.getByLabel("Análise gerada por IA")).toHaveCount(0);
    await secao.getByRole("button", { name: "Analisar com IA" }).click();
    const resposta = page.getByLabel("Análise gerada por IA");
    await expect(resposta).toBeVisible({ timeout: 20_000 });
    await expect(resposta).toContainText("Resposta simulada (mock de testes)");
    await expect(resposta).toContainText("Resumo executivo");
    await expect(resposta).toContainText("RESPOSTA SIMULADA");
    await expect(resposta.getByLabel("Evidências oficiais").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Nova análise" })).toBeVisible();
  });

  test("verificação de evidências: afirmação sem evidência sai das constatações e hipótese aparece como condição", async ({ page }) => {
    await page.goto(`/?${D}`);
    const secao = page.getByRole("region", { name: "Analista de IA" });
    await secao.getByRole("button", { name: "Analisar com IA" }).click();
    // Durante o processamento, a tela informa a etapa e o tempo decorrido.
    await expect(page.getByRole("status").filter({ hasText: "Analisando os indicadores" })).toBeVisible();
    const resposta = page.getByLabel("Análise gerada por IA");
    await expect(resposta).toBeVisible({ timeout: 20_000 });
    const naoValidadas = resposta.getByRole("region", { name: "Afirmações não validadas" });
    await expect(naoValidadas).toContainText("Afirmação simulada sem evidência");
    await expect(resposta.getByRole("region", { name: "Constatações" })).not.toContainText("Afirmação simulada sem evidência");
    await expect(resposta.getByText("Condicionada a hipótese ou pendência")).toBeVisible();
    await expect(resposta.getByText(/^Hipótese:/).first()).toBeVisible();
  });

  test("precificação e simulador têm o botão do analista", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&${D}`);
    await page.getByRole("button", { name: "Analisar este produto com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Resposta simulada", { timeout: 20_000 });

    await page.goto(`/inteligencia/simulador?produto=${VOL60}&${D}&desconto=10`);
    await page.getByRole("button", { name: "Interpretar esta simulação com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Resposta simulada", { timeout: 20_000 });
  });

  test("Fase 11: rentabilidade e investimentos têm o botão do analista", async ({ page }) => {
    await page.goto("/inteligencia/rentabilidade?projecao=d0000000-0000-0000-0010-00000000d001");
    await page.getByRole("button", { name: "Interpretar a rentabilidade com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Resposta simulada", { timeout: 20_000 });
    await page.goto("/inteligencia/investimentos?projeto=d0000000-0000-0000-0014-00000000f001");
    await page.getByRole("button", { name: "Interpretar o investimento com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Resposta simulada", { timeout: 20_000 });
  });

  test("tela Analista IA: contexto, pergunta rápida e pergunta personalizada", async ({ page }) => {
    await page.goto("/inteligencia/analista-ia");
    await expect(page.getByRole("heading", { name: "Analista IA", level: 1 })).toBeVisible();
    const pedido = page.getByRole("form", { name: "Pedido ao analista" });
    await expect(pedido.getByRole("group", { name: "Perguntas rápidas" }).getByRole("button")).toHaveCount(8);
    await pedido.getByRole("button", { name: "Quais produtos exigem maior atenção?" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Quais produtos exigem maior atenção?", { timeout: 20_000 });

    await page.getByRole("button", { name: "Nova análise" }).click();
    await pedido.getByText("Um produto", { exact: true }).click();
    const bateria = pedido.locator("#ia-produto");
    const vol60 = await bateria.locator("option", { hasText: "VOL-60" }).getAttribute("value");
    await bateria.selectOption(vol60!);
    await pedido.getByLabel("3. Ou escreva sua pergunta").fill("Qual o risco de manter este preço?");
    await pedido.getByRole("button", { name: "Analisar", exact: true }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Qual o risco de manter este preço?", { timeout: 20_000 });
  });

  test("pergunta longa demais é limitada no campo", async ({ page }) => {
    await page.goto("/inteligencia/analista-ia");
    const campo = page.getByLabel("3. Ou escreva sua pergunta");
    await campo.fill("a".repeat(600));
    await expect(campo).toHaveValue("a".repeat(500));
  });
});

test("Vendedor não acessa o analista financeiro", async ({ page }) => {
  await entrar(page, "vendedor@popo.local");
  // O menu mostra o item esmaecido e marcado como restrito (padrão das outras telas financeiras).
  await expect(page.getByRole("link", { name: "Analista IA (acesso restrito)" })).toBeVisible();
  await page.goto("/inteligencia/analista-ia");
  await expect(page.getByText("exclusivo para o Administrador e o Gestor")).toBeVisible();
  await expect(page.getByRole("form", { name: "Pedido ao analista" })).toHaveCount(0);
});
