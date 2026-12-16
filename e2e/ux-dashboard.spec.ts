import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** UX-2: dashboard em duas abas, KPIs como atalhos e Central de riscos (dados fictícios locais). */
const DATA = "2026-06-01";
const REF = "d0000000-0000-0000-0010-00000000d001";

test.describe("Dashboard UX-2 (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("abre na visão executiva com indicadores de UMA projeção, iguais aos da DRE", async ({ page }) => {
    await page.goto(`/?aba=executiva&projecao=${REF}`);
    await expect(page.getByRole("link", { name: "Visão executiva" })).toHaveAttribute("aria-current", "page");
    const exec = page.getByRole("region", { name: "Indicadores da projeção" });
    for (const t of ["Faturamento projetado", "Margem de contribuição", "Resultado operacional projetado", "Margem operacional", "Ponto de equilíbrio mensal", "Margem de segurança"]) {
      await expect(exec.getByText(t, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(/não é resultado realizado/)).toBeVisible();
    // Mesmos números da DRE gerencial para a mesma projeção.
    const valores = await exec.locator("p.text-2xl").allInnerTexts();
    await page.goto(`/inteligencia/dre?projecao=${REF}`);
    const dre = page.getByRole("region", { name: "Visão executiva" });
    for (const v of [valores[0]!, valores[2]!, valores[4]!, valores[5]!]) await expect(dre).toContainText(v.trim());
  });

  test("atalho do KPI leva à DRE da mesma projeção", async ({ page }) => {
    await page.goto(`/?aba=executiva&projecao=${REF}`);
    await page.getByRole("region", { name: "Indicadores da projeção" }).getByRole("link", { name: "Ver na DRE" }).first().click();
    await expect(page).toHaveURL(new RegExp(`/inteligencia/dre\\?projecao=${REF}`));
  });

  test("projeção inexistente: aviso e nenhuma troca silenciosa", async ({ page }) => {
    await page.goto("/?aba=executiva&projecao=00000000-0000-0000-0000-000000000000");
    await expect(page.getByText("Projeção do endereço não encontrada")).toBeVisible();
  });

  test("custos: KPIs filtram o ranking exatamente nas baterias contadas", async ({ page }) => {
    await page.goto(`/?aba=custos&data=${DATA}`);
    const cards = page.getByRole("region", { name: "Indicadores principais" });
    await cards.getByText("Produtos abaixo do equilíbrio operacional estimado").locator("..").getByRole("link").click();
    const ranking = page.getByRole("table", { name: "Ranking de atenção financeira" });
    await expect(ranking.locator("tbody tr")).toHaveCount(5);
    await expect(page.getByText(/Mostrando 5 de/)).toBeVisible();
    await page.getByRole("link", { name: "Mostrar todas" }).click();
    await expect(ranking.locator("tbody tr")).not.toHaveCount(5);
    await page.goto(`/?aba=custos&data=${DATA}&filtro=abaixo_alvo`);
    await expect(ranking.locator("tbody tr")).toHaveCount(9);
  });

  test("Central de riscos separa situações exclusivas de indicadores sobrepostos", async ({ page }) => {
    await page.goto(`/?aba=custos&data=${DATA}`);
    await expect(page.getByText("Abaixo do equilíbrio operacional estimado (5)")).toBeVisible();
    await expect(page.getByText("Cobre o equilíbrio, mas não atinge a meta (4)")).toBeVisible();
    await expect(page.getByText("Atinge a meta (0)")).toBeVisible();
    await expect(page.getByText(/Dados insuficientes para classificar \(\d+\)/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indicadores que se sobrepõem às situações" })).toBeVisible();
  });

  test("qualidade: pendente continua identificado mesmo com selos consolidados", async ({ page }) => {
    await page.goto(`/?aba=custos&data=${DATA}`);
    await expect(page.getByText("Qualidade predominante dos dados:")).toBeVisible();
    const ten100 = page.getByRole("table", { name: "Ranking de atenção financeira" }).getByRole("row", { name: /TEN-100/ });
    await expect(ten100).toContainText("Pendente");
  });

  test("filtro inválido é ignorado e links antigos abrem a aba de custos", async ({ page }) => {
    await page.goto(`/?data=${DATA}&filtro=<script>`);
    await expect(page.getByRole("link", { name: "Custos e precificação" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText(/Mostrando \d+ de/)).toHaveCount(0);
  });
});
