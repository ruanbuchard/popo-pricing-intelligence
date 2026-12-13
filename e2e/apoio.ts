import { type Page, expect } from "@playwright/test";

export const SENHA = "demo-local-123";

if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(process.env.E2E_URL ?? "http://127.0.0.1:3100")) {
  throw new Error("Os testes de interface só rodam contra a aplicação local.");
}

export async function entrar(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await expect(page.locator("header")).toBeVisible();
}

export function sufixo() {
  return Date.now().toString(36).toUpperCase().slice(-6);
}
