import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** UX-4: achados QA-02 a QA-04 da validação independente da rc.4. */
const REF = "d0000000-0000-0000-0010-00000000d001";
const MIX = "d0000000-0000-0000-0010-00000000d002";

test.describe("UX-4 (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("QA-02: soma das participações em tempo real e 0% aceito como não participante", async ({ page }) => {
    await page.goto("/inteligencia/dre?nova=composicao#cadastro-projecoes");
    const form = page.getByRole("form", { name: "Nova projeção" });
    const soma = form.getByTestId("soma-participacoes");
    await expect(soma).toContainText("Soma atual: 0%");
    await form.getByLabel("PIX", { exact: true }).fill("70");
    await expect(soma).toContainText("faltam 30 ponto(s)");
    await form.getByLabel("PIX", { exact: true }).fill("100");
    await expect(soma).toContainText("100%. Pronto para salvar.");
    const outras = form.locator("input[name^='m_']:not([name='m_PIX'])");
    for (let i = 0; i < (await outras.count()); i++) await outras.nth(i).fill("0");
    await expect(soma).toContainText("100%. Pronto para salvar.");
    const codigo = `E2E-Z0-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    await form.getByLabel("Código").fill(codigo);
    await form.getByLabel("Mês de referência").fill("2031-06");
    await form.getByLabel("Nome do cenário").fill("Participação com zeros");
    await form.getByLabel(/^Quantidade de VOL-60/).fill("10");
    await form.getByLabel("Origem").fill("Teste");
    await form.getByLabel("Data de referência").fill("2031-05-31");
    await expect(form.getByTestId("data-br")).toHaveText("31/05/2031");
    await form.getByLabel("Responsável").fill("Gestor");
    await form.getByRole("button", { name: "Cadastrar projeção" }).click();
    await expect(page.getByRole("table", { name: "Projeções cadastradas" })).toContainText(codigo);
  });

  test("QA-03: margem de segurança negativa diz que está abaixo do equilíbrio, com a distância em reais", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${MIX}`);
    const card = page.getByText(/Abaixo do equilíbrio em R\$ /).first();
    await expect(card).toBeVisible();
    await expect(page.getByText(/já está abaixo do ponto de equilíbrio/).first()).toBeAttached();
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    await expect(page.getByText(/Folga sobre o equilíbrio: R\$ 80\.000,00/).first()).toBeVisible();
  });

  test("QA-04: campo de data mostra a data escolhida em dd/mm/aaaa", async ({ page }) => {
    await page.goto("/inteligencia/precificacao?data=2026-12-17");
    await expect(page.getByTestId("data-br").first()).toHaveText("17/12/2026");
  });
});
