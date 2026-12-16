import { expect, test } from "@playwright/test";
import { entrar, sufixo } from "./apoio";

test.beforeEach(async ({ page }) => {
  await entrar(page, "gestor@popo.local");
});

test("dashboard mostra pendências e o rateio estimado de 15%", async ({ page }) => {
  // UX-2: o dashboard abre na visão executiva; premissas e pendências ficam em Custos e precificação.
  await page.getByRole("link", { name: "Custos e precificação" }).click();
  await page.getByText("Parâmetros e qualidade dos dados").click();
  await expect(page.getByText("Baterias com dados pendentes").first()).toBeVisible();
  await expect(page.getByText(/^TEN-100 ·/)).toBeVisible();
  const rateio = page.getByRole("region", { name: "Premissas financeiras" }).getByText("Rateio estimado das despesas fixas").locator("..");
  await expect(rateio).toContainText("15,00%");
  // REV-01: nunca "Confirmada". Com dados fictícios, o pior status prevalece.
  await expect(rateio).not.toContainText("Confirmada");
  await expect(rateio).toContainText(/Fictícia|Estimada/);
});

test("fornecedor: cria, edita e inativa sem apagar", async ({ page }) => {
  const codigo = `E2E-${sufixo()}`;
  await page.goto("/cadastros/fornecedores");
  await page.getByRole("link", { name: "Novo" }).click();
  await page.getByLabel("Identificação interna").fill(codigo);
  await page.getByLabel("Nome").fill("Fornecedor de teste (ficticio)");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByRole("status")).toContainText("registrado com sucesso");
  const linha = page.getByRole("row", { name: new RegExp(codigo) });
  await expect(linha).toBeVisible();

  await linha.getByRole("link", { name: `Editar ${codigo}` }).click();
  await page.getByLabel("Contato").fill("contato@teste.exemplo");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("row", { name: new RegExp(codigo) })).toContainText("contato@teste.exemplo");

  await page.getByRole("button", { name: `Inativar ${codigo}` }).click();
  await page.getByRole("button", { name: `Confirmar inativação: Inativar ${codigo}` }).click();
  await expect(page.getByRole("row", { name: new RegExp(codigo) })).toContainText("Inativo");
  await page.reload();
  await expect(page.getByRole("row", { name: new RegExp(codigo) })).toContainText("Inativo");
});

test("validação no servidor: número inválido e pendente com valor", async ({ page }) => {
  await page.goto("/configuracoes/tributos?acao=novo&ent=tributos_venda");
  await page.getByLabel("Nome").fill(`Tributo ${sufixo()}`);
  await page.getByLabel("Alíquota (%)").fill("abc");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("Número inválido. Use vírgula para decimais")).toBeVisible();
  await expect(page.getByLabel("Nome")).not.toHaveValue("");

  await page.getByLabel("Alíquota (%)").fill("5");
  await page.getByLabel("Qualidade do dado").selectOption("pendente");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("Dado pendente fica sem valor")).toBeVisible();

  await page.getByLabel("Alíquota (%)").fill("");
  await page.getByLabel("Qualidade do dado").selectOption("estimada");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByText("nunca vira zero")).toBeVisible();
});

test("tributo com percentual brasileiro é gravado sem perder precisão", async ({ page }) => {
  const nome = `Tributo ${sufixo()}`;
  await page.goto("/configuracoes/tributos?acao=novo&ent=tributos_venda");
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("Alíquota (%)").fill("1,2345");
  await page.getByLabel("Início da vigência").fill("2001-01-01");
  await page.getByLabel("Origem").fill("Teste de interface");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByRole("row", { name: new RegExp(nome) })).toContainText("1,2345%");
  // Encerra a vigência no passado: um tributo de teste vigente mudaria a DRE dos testes seguintes.
  await page.getByRole("row", { name: new RegExp(nome) }).getByRole("link", { name: "Encerrar vigência" }).click();
  await page.getByLabel("Último dia de vigência").fill("2001-12-31");
  await page.getByRole("button", { name: "Encerrar vigência" }).click();
  await expect(page.getByRole("row", { name: new RegExp(nome) })).toContainText("Encerrada");
});

test("REV-06: regra sobreposta na mesma categoria é recusada com mensagem clara", async ({ page }) => {
  await page.goto("/configuracoes/baterias-usadas?acao=novo&ent=regras_bateria_usada");
  await page.locator("#campo-categoria_devolucao_id").selectOption({ label: "P60 · Automotiva 46 a 60 Ah" });
  await page.getByLabel("Adicional sem devolução (R$)").fill("75,00");
  await page.getByLabel("Benefício econômico líquido (R$)").fill("70,00");
  await page.getByLabel("Despesas sobre o adicional (%)").fill("15");
  await page.getByLabel("Origem").fill("Teste de interface");
  await page.getByLabel("Início da vigência").fill("2026-06-01");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("Já existe um registro vigente nesse período");
});

test("custo corrigido vira registro novo e o original continua no histórico", async ({ page }) => {
  // Bateria nova para não depender da ordem dos testes.
  const codigo = `E2E-${sufixo()}`;
  await page.goto("/cadastros/baterias?acao=novo&ent=produtos");
  await page.getByLabel("Código interno").fill(codigo);
  await page.getByLabel("Marca").fill("Teste");
  await page.getByLabel("Modelo").fill("Correcao");
  await page.locator("#campo-categoria").selectOption("automotiva");
  await page.getByLabel("Capacidade (Ah)").fill("60");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  await page.goto("/cadastros/custos?acao=novo&ent=custos_aquisicao");
  await page.locator("#campo-produto_id").selectOption({ label: `${codigo} · Teste Correcao` });
  await page.getByLabel("Custo unitário (R$)").fill("300,00");
  await page.getByLabel("Origem").fill("Nota fictícia");
  await page.getByRole("button", { name: "Registrar" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const secao = page.locator("#custos_aquisicao");
  await secao.getByRole("row", { name: new RegExp(`${codigo}.*R\\$ 300,00`) }).getByRole("link", { name: "Corrigir" }).click();
  await page.getByLabel("Custo unitário (R$)").fill("310,50");
  await page.getByLabel("Origem").fill("Nota fictícia corrigida");
  await page.getByRole("button", { name: "Registrar correção" }).click();
  await expect(secao.getByRole("row", { name: new RegExp(`${codigo}.*R\\$ 300,00.*Corrigido`) })).toBeVisible();
  await expect(secao.getByRole("row", { name: new RegExp(`${codigo}.*R\\$ 310,50.*Correção`) })).toBeVisible();
});

test("encerrar vigência mantém o valor no histórico", async ({ page }) => {
  const nome = `Despesa ${sufixo()}`;
  await page.goto("/configuracoes/despesas-variaveis?acao=novo&ent=despesas_variaveis");
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("Percentual (%)").fill("0,5");
  await page.getByLabel("Origem").fill("Teste de interface");
  await page.getByLabel("Início da vigência").fill("2026-01-01");
  await page.getByRole("button", { name: "Registrar" }).click();
  const linha = page.getByRole("row", { name: new RegExp(nome) });
  await linha.getByRole("link", { name: "Encerrar vigência" }).click();
  await page.getByLabel("Último dia de vigência").fill("2026-03-31");
  await page.getByRole("button", { name: "Encerrar vigência" }).click();
  await expect(page.getByRole("row", { name: new RegExp(nome) })).toContainText("Encerrada");
  await expect(page.getByRole("row", { name: new RegExp(nome) })).toContainText("0,50%");
});

test("auditoria registra as alterações feitas pela interface", async ({ page }) => {
  await page.goto("/administracao/auditoria");
  await expect(page.getByRole("heading", { name: "Auditoria" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Você" }).first()).toBeVisible();
});

test("despesas variáveis reúnem as operacionais e as financeiras (taxas de recebimento)", async ({ page }) => {
  await page.goto("/configuracoes/despesas-variaveis");
  await expect(page.getByRole("heading", { name: "Despesas variáveis", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Seções de despesas variáveis" })).toBeVisible();
  const operacionais = page.locator("#despesas_variaveis");
  const financeiras = page.locator("#condicoes_pagamento");
  await expect(operacionais.getByRole("heading", { name: "Despesas variáveis operacionais" })).toBeVisible();
  await expect(financeiras.getByRole("heading", { name: "Despesas variáveis financeiras (taxas de recebimento)" })).toBeVisible();
  // Taxas continuam cadastradas por modalidade, com vigência e qualidade (mesma tabela de antes).
  for (const codigo of ["PIX", "DEBITO", "CREDITO-VISTA", "CREDITO-10X"]) {
    await expect(financeiras.getByRole("row", { name: new RegExp(`^${codigo}\\b`) }).first()).toBeVisible();
  }
  // Novas taxas são cadastradas pela própria tela de despesas variáveis.
  await expect(financeiras.getByRole("link", { name: /Novo|Nova/ })).toHaveAttribute("href", /^\/configuracoes\/despesas-variaveis\?acao=novo&ent=condicoes_pagamento/);
  // Não há mais item separado no menu, e o endereço antigo leva à seção financeira.
  await expect(page.getByRole("link", { name: "Taxas de recebimento", exact: true })).toHaveCount(0);
  await page.goto("/configuracoes/condicoes-pagamento");
  await expect(page).toHaveURL(/\/configuracoes\/despesas-variaveis#condicoes_pagamento$/);
});
