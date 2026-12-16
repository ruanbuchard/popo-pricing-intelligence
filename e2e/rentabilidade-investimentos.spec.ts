import { expect, test } from "@playwright/test";
import { entrar, sufixo } from "./apoio";

/**
 * Fase 11: Rentabilidade e ROI e investimentos. Valores esperados calculados
 * à parte (capital 320 mil, retorno 6,25%; investimento 10 mil com 6 mil + 6 mil
 * a 10% a.m.: ROI 20%, VPL 413,22, TIR 13,07% a.m., payback 2 meses).
 */
const REF = "d0000000-0000-0000-0010-00000000d001";
const CAMPANHA = "d0000000-0000-0000-0014-00000000f001";
const TESTADOR = "d0000000-0000-0000-0014-00000000f002";
const SISTEMA = "d0000000-0000-0000-0014-00000000f003";

test.describe("Rentabilidade (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("menu leva à Rentabilidade e o cenário de referência mostra 6,25%", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Rentabilidade", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Rentabilidade", level: 1 })).toBeVisible();
    await page.goto(`/inteligencia/rentabilidade?projecao=${REF}`);
    const tabela = page.getByRole("table", { name: "Decomposição da rentabilidade" });
    await expect(tabela.getByRole("row", { name: /Capital operacional \(base\)/ })).toContainText("R$ 320.000,00");
    await expect(tabela.getByRole("row", { name: /Margem operacional/ })).toContainText("10,00%");
    await expect(tabela.getByRole("row", { name: /Giro do capital/ })).toContainText("0,625×");
    await expect(tabela.getByRole("row", { name: /Retorno operacional \(margem × giro\)/ })).toContainText("6,25%");
    await expect(tabela.getByRole("row", { name: /retorno anual simples/i })).toContainText("75,00%");
    await expect(page.getByText("Não é ROIC contábil, ROE, ROA nem rentabilidade líquida", { exact: false })).toBeVisible();
  });

  test("projeção sem capital do mesmo mês não usa capital de outro mês", async ({ page }) => {
    await page.goto(`/inteligencia/rentabilidade?projecao=${REF}&novo=consolidado#capital`);
    const form = page.getByRole("form", { name: "Novo capital operacional" });
    await expect(form).toBeVisible();
    // Mês sem projeção: cadastro aceito, mas a projeção de 01/2027 continua com 320 mil.
    const ano = 2040 + (Date.now() % 40);
    await form.getByLabel("Mês de referência").fill(`${ano}-03`);
    await form.getByLabel("Capital operacional informado (R$)").fill("150000");
    await form.getByLabel("Critério de avaliação").fill("Teste E2E consolidado");
    await form.getByLabel("Origem").fill("Teste E2E");
    await form.getByLabel("Data de referência").fill("2026-12-15");
    await form.getByLabel("Responsável").fill("Teste E2E");
    await form.getByRole("button", { name: "Registrar capital" }).click();
    await expect(page.getByRole("table", { name: /Posições de capital/ })).toContainText(`03/${ano}`);
    const tabela = page.getByRole("table", { name: "Decomposição da rentabilidade" });
    await expect(tabela.getByRole("row", { name: /Capital operacional \(base\)/ })).toContainText("R$ 320.000,00");
    // Arquiva ao final para não acumular dados de teste.
    await page.getByRole("button", { name: `Arquivar capital de 03/${ano}` }).click();
    await page.getByRole("button", { name: `Confirmar arquivamento: Arquivar capital de 03/${ano}` }).click();
    await expect(page.getByRole("table", { name: /Posições de capital/ }).getByRole("row", { name: new RegExp(`03/${ano}`) })).toContainText("Arquivad");
  });
});

test.describe("ROI e investimentos (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("cenário obrigatório: ROI 20%, payback 2 meses, VPL 413,22 e TIR 13,07% a.m.", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "ROI e investimentos" }).click();
    await expect(page.getByRole("heading", { name: "ROI e investimentos", level: 1 })).toBeVisible();
    await page.goto(`/inteligencia/investimentos?projeto=${CAMPANHA}`);
    const ind = page.getByRole("region", { name: "Indicadores do investimento" });
    await expect(ind).toContainText("20,00%");
    await expect(ind).toContainText("2 meses");
    await expect(ind).toContainText("1,67");
    await expect(ind).toContainText("R$ 413,22");
    await expect(ind).toContainText("13,07% a.m.");
    await expect(page.getByText("O resultado operacional da DRE não é usado como fluxo de caixa do investimento.")).toBeVisible();
  });

  test("VPL negativo e recuperação só no fim do horizonte", async ({ page }) => {
    await page.goto(`/inteligencia/investimentos?projeto=${SISTEMA}`);
    const ind = page.getByRole("region", { name: "Indicadores do investimento" });
    await expect(ind).toContainText("24 meses");
    await expect(ind).toContainText("R$ -");
  });

  test("sensibilidade não altera o projeto e mostra investimento não recuperado", async ({ page }) => {
    await page.goto(`/inteligencia/investimentos?projeto=${CAMPANHA}&s_ben=-20#sensibilidade`);
    const sim = page.getByRole("table", { name: "Cenário inicial e cenário simulado do investimento" });
    await expect(sim.getByRole("row", { name: /ROI acumulado/ })).toContainText("-4,00%");
    await expect(sim.getByRole("row", { name: /Payback simples/ })).toContainText("Investimento não recuperado no período projetado.");
    await expect(sim.getByRole("row", { name: /VPL/ })).toContainText("R$ -1.669,42");
    await page.goto(`/inteligencia/investimentos?projeto=${CAMPANHA}`);
    await expect(page.getByRole("region", { name: "Indicadores do investimento" })).toContainText("20,00%");
  });

  test("comparação aponta diferenças sem eleger vencedor", async ({ page }) => {
    await page.goto(`/inteligencia/investimentos?projeto=${CAMPANHA}&comparar=${CAMPANHA}&comparar=${TESTADOR}#comparacao`);
    const tabela = page.getByRole("table", { name: "Comparação dos projetos selecionados" });
    await expect(tabela).toContainText("INV-CAMPANHA");
    await expect(tabela).toContainText("INV-TESTADOR");
    await expect(page.getByText(/horizonte/i).first()).toBeVisible();
    await expect(page.getByText(/não é automaticamente/).first()).toBeVisible();
  });

  test("cadastra um investimento de fluxo constante e calcula o payback de 10 meses", async ({ page }) => {
    const codigo = `E2E-${sufixo()}`;
    await page.goto("/inteligencia/investimentos?novo=constante#projetos");
    const form = page.getByRole("form", { name: "Novo investimento" });
    await form.getByLabel("Código").fill(codigo);
    await form.getByLabel("Nome do investimento").fill("Investimento de teste");
    await form.getByLabel("Investimento inicial (R$)").fill("30000");
    await form.getByLabel("Data de início").fill("2027-01-01");
    await form.getByLabel("Horizonte (períodos)").fill("12");
    await form.getByLabel("Benefício econômico incremental (R$)").fill("3000");
    await form.getByLabel("Custos incrementais (R$)").fill("0");
    await form.getByLabel("Origem").fill("Teste E2E");
    await form.getByLabel("Data de referência").fill("2026-12-15");
    await form.getByLabel("Responsável").fill("Teste E2E");
    await form.getByRole("button", { name: "Cadastrar investimento" }).click();
    await page.getByRole("link", { name: `Ver ${codigo}` }).click();
    const ind = page.getByRole("region", { name: "Indicadores do investimento" });
    await expect(ind).toContainText("10 meses");
    await expect(ind).toContainText("20,00%");
    await page.getByRole("button", { name: `Arquivar ${codigo}` }).click();
    await page.getByRole("button", { name: `Confirmar arquivamento: Arquivar ${codigo}` }).click();
    await expect(page.getByRole("button", { name: `Reativar ${codigo}` })).toBeVisible();
  });
});

test.describe("Perfil Vendedor", () => {
  test("não acessa Rentabilidade nem ROI e investimentos", async ({ page }) => {
    await entrar(page, "vendedor@popo.local");
    for (const rota of ["/inteligencia/rentabilidade", "/inteligencia/investimentos"]) {
      await page.goto(rota);
      await expect(page.getByText(/acesso restrito|não tem permissão/i).first()).toBeVisible();
      await expect(page.getByText("R$ 413,22")).toHaveCount(0);
    }
  });
});
