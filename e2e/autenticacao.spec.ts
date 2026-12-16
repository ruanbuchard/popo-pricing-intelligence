import { expect, test } from "@playwright/test";
import { SENHA, entrar } from "./apoio";

test("sem sessão, qualquer tela volta para o login", async ({ page }) => {
  await page.goto("/cadastros/custos");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Dados fictícios para demonstração")).toBeVisible();
});

test("senha errada mostra mensagem sem revelar se o e-mail existe", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("gestor@popo.local");
  await page.getByLabel("Senha").fill("errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText("E-mail ou senha incorretos.");
});

test("usuário inativo não entra", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("inativo@popo.local");
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("acesso está desativado");
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

test("gestor entra, vê perfil, ambiente e versão, e sai", async ({ page }) => {
  await entrar(page, "gestor@popo.local");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const cabecalho = page.locator("header");
  await expect(cabecalho.getByText("Gustavo Gestor (demo)")).toBeVisible();
  await expect(cabecalho.getByText("Gestor", { exact: true })).toBeVisible();
  await expect(cabecalho.getByText("Desenvolvimento")).toBeVisible();
  await expect(cabecalho.getByText(/^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/)).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/cadastros/baterias");
  await expect(page).toHaveURL(/\/login$/);
});

test("vendedor não vê custos, despesas nem auditoria", async ({ page }) => {
  await entrar(page, "vendedor@popo.local");
  await expect(page.getByText("Custos, despesas, margens e parâmetros financeiros são visíveis só")).toBeVisible();
  for (const rota of ["/cadastros/custos", "/configuracoes/despesas-fixas", "/configuracoes/metas-rentabilidade", "/administracao/auditoria"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { name: "Acesso restrito" })).toBeVisible();
    await expect(page.getByText("R$")).toHaveCount(0);
  }
});
