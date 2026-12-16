import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** UX-1 (M-04, M-12, M-23): atalhos com contexto, bateria nunca trocada em silêncio, estados e termos. */
const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const PLANO_JUL = "d0000000-0000-0000-0018-000000002707";

test.describe("gestor", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("Precificação → Simulador preserva bateria, data, base e modalidade; voltar mantém o contexto", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&data=2026-12-10&base=reposicao&condicao=DEBITO`);
    await expect(page.getByRole("heading", { name: "Voltara V60 Plus" })).toBeVisible();
    await page.getByRole("link", { name: "Simular desconto de VOL-60" }).click();
    await expect(page).toHaveURL(/\/inteligencia\/simulador\?/);
    const url = new URL(page.url());
    expect(url.searchParams.get("produto")).toBe(VOL60);
    expect(url.searchParams.get("data")).toBe("2026-12-10");
    expect(url.searchParams.get("base")).toBe("reposicao");
    expect(url.searchParams.get("condicao")).toBe("DEBITO");
    await expect(page.getByLabel("Bateria", { exact: true })).toHaveValue(VOL60);
    await expect(page.getByLabel("Base de custo")).toHaveValue("reposicao");
    await expect(page.getByLabel("Modalidade de recebimento")).toHaveValue("DEBITO");

    // Do simulador de volta à precificação, pelo atalho e pelo botão Voltar do navegador.
    await page.getByRole("link", { name: "Ver precificação de VOL-60" }).click();
    await expect(page.getByRole("heading", { name: "Voltara V60 Plus" })).toBeVisible();
    await page.goBack();
    await expect(page.getByLabel("Bateria", { exact: true })).toHaveValue(VOL60);
  });

  test("Simulador com bateria inexistente não escolhe outra no lugar", async ({ page }) => {
    await page.goto("/inteligencia/simulador?produto=d0000000-0000-0000-0000-00000000ffff");
    await expect(page.getByText("Bateria não encontrada")).toBeVisible();
    await expect(page.getByLabel("Bateria", { exact: true })).toHaveValue("");
    await expect(page.getByRole("region", { name: "Resultado da simulação" })).toHaveCount(0);
  });

  test("Simulador e Precificação com identificador inválido pedem uma escolha", async ({ page }) => {
    for (const rota of ["simulador", "precificacao"]) {
      await page.goto(`/inteligencia/${rota}?produto=nao-e-um-id`);
      await expect(page.getByText("Endereço com bateria inválida")).toBeVisible();
      await expect(page.getByLabel("Bateria", { exact: true })).toHaveValue("");
    }
  });

  test("ranking do dashboard abre o Simulador da bateria da linha, com os filtros do dashboard", async ({ page }) => {
    await page.goto("/?data=2026-12-15&base=aquisicao&condicao=PIX");
    await page.getByRole("row", { name: /VOL-60/ }).getByRole("link", { name: "Simular" }).click();
    await page.waitForURL(/\/inteligencia\/simulador/);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/inteligencia/simulador");
    expect(url.searchParams.get("produto")).toBe(VOL60);
    expect(url.searchParams.get("data")).toBe("2026-12-15");
    expect(url.searchParams.get("condicao")).toBe("PIX");
  });

  test("DRE: código da composição abre a precificação na competência; projeção inexistente é avisada", async ({ page }) => {
    await page.goto(`/inteligencia/dre?projecao=${PLANO_JUL}`);
    await page.getByRole("link", { name: "VOL-60" }).first().click();
    await page.waitForURL(/\/inteligencia\/precificacao/);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/inteligencia/precificacao");
    expect(url.searchParams.get("produto")).toBe(VOL60);
    expect(url.searchParams.get("data")).toBe("2027-07-01");
    await page.goto("/inteligencia/dre?projecao=d0000000-0000-0000-0018-0000000000ff");
    await expect(page.getByText("Projeção do endereço não encontrada")).toBeVisible();
  });

  test("termos internos não aparecem para o Gestor", async ({ page }) => {
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}`);
    await expect(page.locator("main")).not.toContainText("Fase 08");
    await expect(page.getByText("Detalhes técnicos (administrador)")).toHaveCount(0);
    await page.goto("/?aba=custos");
    await expect(page.getByLabel("Contexto da análise")).not.toContainText("Motor financeiro");
  });

  test("endereço inexistente mostra página em português", async ({ page }) => {
    await page.goto("/nao-existe-esta-tela");
    await expect(page.getByRole("heading", { name: "Este endereço não existe" })).toBeVisible();
  });

  test("menu: nenhum rótulo cortado", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const cortados = await page.getByRole("navigation", { name: "Menu principal" }).locator("a span").evaluateAll((els) =>
      els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    );
    expect(cortados).toEqual([]);
  });
});

test.describe("administrador", () => {
  test("vê os detalhes técnicos e o estado real do Analista IA", async ({ page }) => {
    await entrar(page, "admin@popo.local");
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}`);
    await expect(page.getByText("Detalhes técnicos (administrador)")).toBeVisible();
    await page.goto("/administracao/configuracoes");
    await expect(page.locator("main")).not.toContainText("Fase 08");
  });
});

test.describe("vendedor", () => {
  test("atalho com bateria na URL não libera dados financeiros", async ({ page }) => {
    await entrar(page, "vendedor@popo.local");
    await page.goto(`/inteligencia/precificacao?produto=${VOL60}`);
    await expect(page.getByText(/restrit/i).first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Preço-alvo");
    await page.goto(`/inteligencia/simulador?produto=${VOL60}`);
    await expect(page.locator("main")).not.toContainText("Margem de contribuição");
  });
});
