import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/**
 * Fase 09: roteiro de homologação funcional (ambiente LOCAL, dados fictícios,
 * IA com provedor SIMULADO). Percorre os 18 fluxos da homologação final com
 * Administrador e Gestor e guarda uma captura de cada etapa.
 * Só roda com E2E_EVIDENCIAS_F09=pasta.
 */
const pasta = process.env.E2E_EVIDENCIAS_F09;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F09 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const D = "data=2026-12-14";
const VOL60 = "d0000000-0000-0000-0000-00000000a003";

const TELAS: Array<[string, string]> = [
  ["04-baterias", "/cadastros/baterias"],
  ["05-fornecedores", "/cadastros/fornecedores"],
  ["06-historico-custos", "/cadastros/custos"],
  ["08-despesas-fixas", "/configuracoes/despesas-fixas"],
  ["09-tributos", "/configuracoes/tributos"],
  ["10-metas-rentabilidade", "/configuracoes/metas-rentabilidade"],
];

for (const [email, perfil] of [
  ["admin@popo.local", "administrador"],
  ["gestor@popo.local", "gestor"],
] as const) {
  test(`homologação funcional: ${perfil}`, async ({ page }) => {
    test.setTimeout(240_000);
    const foto = (nome: string, inteira = false) => page.screenshot({ path: `${pasta}/${perfil}/${nome}.png`, fullPage: inteira });

    await page.goto("/login");
    await foto("01-login");
    await entrar(page, email);

    await page.goto(`/?${D}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foto("02-dashboard");
    await page.goto(`/?${D}&modalidade=credito_10x&base=reposicao`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foto("03-dashboard-filtros");

    for (const [nome, rota] of TELAS) {
      await page.goto(rota);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await foto(nome, true);
    }

    await page.goto("/configuracoes/despesas-variaveis");
    await expect(page.getByRole("heading", { name: "Despesas variáveis financeiras (taxas de recebimento)" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: "Taxas de recebimento", exact: true })).toHaveCount(0);
    await foto("07-despesas-variaveis", true);

    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&${D}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foto("11-precificacao-vol60", true);

    await page.goto(`/inteligencia/simulador?produto=${VOL60}&${D}&desconto=10`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await foto("12-simulador-desconto-10", true);

    await page.goto(`/?${D}`);
    const pend = page.getByText("TEN-100").first();
    await pend.scrollIntoViewIfNeeded();
    await foto("13-dados-pendentes");

    const ia = page.getByRole("region", { name: "Analista de IA" });
    await ia.scrollIntoViewIfNeeded();
    await ia.getByRole("button", { name: "Analisar com IA" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Analisando os indicadores" })).toBeVisible();
    await ia.screenshot({ path: `${pasta}/${perfil}/14a-analista-processando.png` });
    await expect(page.getByLabel("Análise gerada por IA")).toBeVisible({ timeout: 20_000 });
    await ia.screenshot({ path: `${pasta}/${perfil}/14-analista-dashboard.png` });

    await page.goto(`/inteligencia/precificacao?produto=${VOL60}&${D}`);
    await page.getByRole("button", { name: "Analisar este produto com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("region", { name: "Analista de IA" }).screenshot({ path: `${pasta}/${perfil}/15-analista-precificacao.png` });

    await page.goto(`/inteligencia/simulador?produto=${VOL60}&${D}&desconto=10`);
    await page.getByRole("button", { name: "Interpretar esta simulação com IA" }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("region", { name: "Analista de IA" }).screenshot({ path: `${pasta}/${perfil}/16-analista-simulador.png` });

    await page.goto("/inteligencia/analista-ia");
    const pedido = page.getByRole("form", { name: "Pedido ao analista" });
    await pedido.getByLabel("3. Ou escreva sua pergunta").fill("Quais produtos devo revisar primeiro?");
    await pedido.getByRole("button", { name: "Analisar", exact: true }).click();
    await expect(page.getByLabel("Análise gerada por IA")).toContainText("Quais produtos devo revisar primeiro?", { timeout: 20_000 });
    await foto("17-pergunta-personalizada", true);

    await page.getByRole("button", { name: "Sair" }).click();
    await page.waitForURL((u) => u.pathname.startsWith("/login"));
    await foto("18-logout");
  });
}
