import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Gera as capturas de tela da Fase 05. Só roda com E2E_EVIDENCIAS=pasta. */
const pasta = process.env.E2E_EVIDENCIAS;
test.skip(!pasta, "Defina E2E_EVIDENCIAS para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const TELAS: [string, string][] = [
  ["/", "02-dashboard"],
  ["/cadastros/baterias", "03-baterias"],
  ["/cadastros/fornecedores", "04-fornecedores"],
  ["/cadastros/custos", "05-historico-custos"],
  ["/configuracoes/tributos", "06-tributos"],
  ["/configuracoes/despesas-variaveis", "07-despesas-variaveis"],
  ["/configuracoes/despesas-fixas", "08-despesas-fixas-rateio"],
  ["/configuracoes/condicoes-pagamento", "09-condicoes-pagamento"],
  ["/configuracoes/baterias-usadas", "10-baterias-usadas"],
  ["/configuracoes/politica-precos", "11-politica-precos"],
  ["/administracao/auditoria", "12-auditoria"],
  ["/administracao/configuracoes", "13-configuracoes"],
  ["/inteligencia/precificacao", "14-precificacao-em-desenvolvimento"],
  ["/configuracoes/tributos?acao=novo&ent=tributos_venda", "15-formulario-tributo"],
];

test("capturas das telas", async ({ page }) => {
  await page.goto("/login");
  await page.screenshot({ path: `${pasta}/01-login.png` });
  await entrar(page, "gestor@popo.local");
  for (const [rota, nome] of TELAS) {
    await page.goto(rota);
    await expect(page.locator("header")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: true });
  }
  await page.getByRole("button", { name: "Sair" }).click();
  await entrar(page, "vendedor@popo.local");
  await page.goto("/cadastros/custos");
  await expect(page.getByRole("heading", { name: "Acesso restrito" })).toBeVisible();
  await page.screenshot({ path: `${pasta}/16-vendedor-acesso-restrito.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("header")).toBeVisible();
  await page.screenshot({ path: `${pasta}/17-celular.png` });
});
