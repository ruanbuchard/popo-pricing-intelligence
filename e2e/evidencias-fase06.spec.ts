import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Capturas da Fase 06 após o realinhamento do produto (ambiente LOCAL, dados fictícios). Só roda com E2E_EVIDENCIAS_F06=pasta. */
const pasta = process.env.E2E_EVIDENCIAS_F06;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F06 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const VOL60 = "d0000000-0000-0000-0000-00000000a003";
const D = "data=2026-12-14";
const P = `/inteligencia/precificacao?produto=${VOL60}&${D}`;
const S = `/inteligencia/simulador?produto=${VOL60}&${D}`;

async function foto(page: import("@playwright/test").Page, rota: string, nome: string, opcoes: { secao?: string; abrir?: string; inteira?: boolean } = {}) {
  await page.goto(rota);
  await expect(page.locator("header")).toBeVisible();
  await page.waitForLoadState("networkidle");
  if (opcoes.abrir) await page.getByText(opcoes.abrir).click();
  if (opcoes.secao) {
    const alvo = page.getByRole("heading", { name: opcoes.secao }).locator("xpath=ancestor::div[contains(@class,'rounded-lg')][1]");
    await alvo.scrollIntoViewIfNeeded();
    await alvo.screenshot({ path: `${pasta}/${nome}.png` });
    return;
  }
  await page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: opcoes.inteira ?? true });
}

test("capturas da Fase 06", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "gestor@popo.local");
  await foto(page, P, "01-precificacao");
  await foto(page, P, "02-composicao-financeira", { secao: "Composição financeira" });
  await foto(page, P, "03-preco-atual-x-alvo", { secao: "Preço atual × preço-alvo" });
  await foto(page, P, "04-memoria-de-calculo", { abrir: "Entenda o cálculo (memória de cálculo)" });
  await foto(page, `${S}&desconto=0`, "05-simulador-sem-desconto");
  await foto(page, `${S}&desconto=7`, "06-simulador-7");
  await foto(page, `${S}&desconto=10`, "07-simulador-10");
  await foto(page, `${S}&desconto=10`, "08-taxas-mesmo-preco", { secao: "Taxas de recebimento com o mesmo preço" });
  await foto(page, `${S}&desconto=10`, "09-comparacao-cenarios", { secao: "Comparação de cenários" });
  await foto(page, `${S}&preco=477,77`, "10-preco-simulado", { inteira: false });
  await page.goto(`/inteligencia/precificacao?${D}`);
  const ten = await page.getByLabel("Bateria", { exact: true }).locator("option", { hasText: "TEN-100" }).getAttribute("value");
  await foto(page, `/inteligencia/precificacao?produto=${ten}&${D}`, "11-produto-dados-pendentes");
  await foto(page, "/configuracoes/metas-rentabilidade", "16-metas-rentabilidade", { inteira: false });
  await foto(page, P, "17-precos-de-referencia", { secao: "Preços de referência" });
  await foto(page, P, "18-precificacao-por-modalidade", { secao: "Precificação por modalidade de recebimento" });
  await foto(page, `${S}&desconto=0`, "19-simulador-preco-por-modalidade", { abrir: "Análise de precificação: preço por modalidade para a mesma meta", secao: "Preço necessário em cada modalidade" });
  await foto(page, "/configuracoes/despesas-variaveis#condicoes_pagamento", "20-taxas-de-recebimento", { inteira: false });
  await page.getByRole("button", { name: "Sair" }).click();

  await entrar(page, "vendedor@popo.local");
  await foto(page, `/inteligencia/simulador?produto=${VOL60}&desconto=5`, "12-vendedor-consulta");
  await foto(page, `/inteligencia/simulador?produto=${VOL60}&desconto=10`, "13-vendedor-funcionalidade-futura");
  await foto(page, "/inteligencia/precificacao", "14-vendedor-acesso-restrito", { inteira: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.setViewportSize({ width: 390, height: 844 });
  await foto(page, `/inteligencia/simulador?produto=${VOL60}&desconto=7`, "15-vendedor-celular");
});
