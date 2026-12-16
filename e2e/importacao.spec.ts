import { expect, test } from "@playwright/test";
import { COLUNA_EXEMPLO, MODELOS } from "../src/modules/importacao/modelos";
import { gerarPlanilha } from "../src/modules/importacao/xlsx";
import { entrar, sufixo } from "./apoio";

/** Fase 12.1: central de importação (dados fictícios, ambiente local). */
function arquivo(modelo: string, linhas: Record<string, string>[]): Buffer {
  const m = MODELOS.find((x) => x.id === modelo)!;
  const cab = [COLUNA_EXEMPLO, ...m.colunas.map((c) => c.rotulo)];
  const dados = linhas.map((l) => ["", ...m.colunas.map((c) => l[c.chave] ?? "")]);
  return Buffer.from(gerarPlanilha([{ nome: m.aba, linhas: [cab, ...dados] }]));
}

async function enviar(page: import("@playwright/test").Page, modelo: string, nome: string, conteudo: Buffer, mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
  await page.goto("/administracao/importacao");
  const form = page.getByRole("form", { name: "Validar arquivo de importação" });
  await form.getByLabel("1. Modelo").selectOption(modelo);
  await form.getByLabel(/2\. Arquivo/).setInputFiles({ name: nome, mimeType: mime, buffer: conteudo });
  await form.getByRole("button", { name: "Validar e ver prévia" }).click();
}

test.describe("Importação (Gestor)", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page, "gestor@popo.local");
  });

  test("menu leva à Importação e o modelo Excel é baixado", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Importação" }).click();
    await expect(page.getByRole("heading", { name: "Importação", level: 1 })).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Baixar modelo Excel" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^popo-modelo-importacao-.*\.xlsx$/);
  });

  test("prévia, confirmação explícita, gravação, auditoria e importação repetida bloqueada", async ({ page }) => {
    const s = sufixo();
    const conteudo = arquivo("fornecedores", [
      { codigo: `IMP-A${s}`, nome: "Fornecedor importado A" },
      { codigo: `IMP-B${s}`, nome: "Fornecedor importado B" },
      { codigo: "FORN-ALFA", nome: "Já existe" },
    ]);
    await enviar(page, "fornecedores", `fornecedores-${s}.xlsx`, conteudo);
    const previa = page.getByRole("region", { name: "Prévia da importação" });
    await expect(previa).toContainText("Prévia (não gravada)");
    await expect(previa).toContainText("2 novos");
    // Nada foi gravado ainda.
    await page.goto("/cadastros/fornecedores");
    await expect(page.getByText(`IMP-A${s}`)).toHaveCount(0);
    await page.goBack();

    const confirmar = page.getByRole("form", { name: "Confirmar importação" });
    await confirmar.getByRole("checkbox").check();
    await confirmar.getByRole("button", { name: "Gravar 2 registros" }).click();
    await expect(previa).toContainText("Importação gravada");
    await expect(previa).toContainText("2 registro(s) novo(s)");

    await page.goto("/cadastros/fornecedores");
    await expect(page.getByText(`IMP-A${s}`)).toBeVisible();
    await page.goto("/administracao/auditoria");
    await expect(page.getByText(/Importação|importacoes/).first()).toBeVisible();

    await enviar(page, "fornecedores", `de-novo-${s}.xlsx`, conteudo);
    await expect(page.getByRole("form", { name: "Validar arquivo de importação" }).getByRole("alert")).toContainText("já foi importado");
  });

  test("F12-R01: Fornecedores, Baterias e Custos do MESMO arquivo; repetir Fornecedores é bloqueado", async ({ page }) => {
    const s = sufixo();
    const aba = (modelo: string, linhas: Record<string, string>[]) => {
      const m = MODELOS.find((x) => x.id === modelo)!;
      return { nome: m.aba, linhas: [[COLUNA_EXEMPLO, ...m.colunas.map((c) => c.rotulo)], ...linhas.map((l) => ["", ...m.colunas.map((c) => l[c.chave] ?? "")])] };
    };
    const forn = `F12F${s}`;
    const bat = `F12B${s}`;
    const origem = { status_dado: "ficticia", origem: "Teste E2E", data_referencia: "15/12/2026", responsavel: "Teste" };
    const unico = Buffer.from(gerarPlanilha([
      aba("fornecedores", [{ codigo: forn, nome: "Fornecedor multiaba" }]),
      aba("produtos", [{ codigo: bat, marca: "Marca F12", modelo: "60Ah", categoria: "automotiva", capacidade_ah: "60", fornecedor_codigo: forn }]),
      aba("custos_aquisicao", [{ produto_codigo: bat, fornecedor_codigo: forn, vigencia_inicio: "01/01/2032", custo_unitario: "355,00", ...origem }]),
    ]));
    const previa = page.getByRole("region", { name: "Prévia da importação" });
    const gravar = async () => {
      const f = page.getByRole("form", { name: "Confirmar importação" });
      await f.getByRole("checkbox").check();
      await f.getByRole("button", { name: "Gravar 1 registro" }).click();
      await expect(previa).toContainText("Importação gravada");
    };
    for (const modelo of ["fornecedores", "produtos", "custos_aquisicao"]) {
      await enviar(page, modelo, `unico-${s}.xlsx`, unico);
      await expect(previa).toContainText("1 novos");
      await gravar();
    }
    await enviar(page, "fornecedores", `unico-${s}.xlsx`, unico);
    await expect(page.getByRole("form", { name: "Validar arquivo de importação" }).getByRole("alert")).toContainText("já foi importado");
    await page.goto("/cadastros/fornecedores");
    await expect(page.getByText(forn)).toHaveCount(1);
  });

  test("erros por linha e duplicidade impedem a gravação", async ({ page }) => {
    const s = sufixo();
    await enviar(page, "despesas_variaveis", `erros-${s}.xlsx`, arquivo("despesas_variaveis", [
      { nome: `Comissão ${s}`, taxa: "3,5", vigencia_inicio: "01/01/2031", status_dado: "ficticia", origem: "Teste E2E", data_referencia: "15/12/2026", responsavel: "Teste" },
      { nome: `Comissão ${s}`, taxa: "4", vigencia_inicio: "01/01/2031", status_dado: "ficticia", origem: "Teste E2E", data_referencia: "15/12/2026", responsavel: "Teste" },
      { nome: `Sem valor ${s}`, taxa: "", vigencia_inicio: "01/01/2031", status_dado: "estimada", origem: "Teste E2E", data_referencia: "15/12/2026", responsavel: "Teste" },
    ]));
    const previa = page.getByRole("region", { name: "Prévia da importação" });
    await expect(previa).toContainText("3 com erro");
    await expect(previa).toContainText("Duplicada no arquivo");
    await expect(previa).toContainText("ausente nunca vira zero");
    await expect(page.getByRole("form", { name: "Confirmar importação" })).toHaveCount(0);
    await previa.getByRole("button", { name: "Descartar prévia" }).click();
    await expect(previa).toContainText("Cancelada");
  });

  test("arquivo que não é .xlsx e aba ausente são recusados sem gravar", async ({ page }) => {
    await enviar(page, "fornecedores", "dados.csv", Buffer.from("codigo;nome\nX;Y"), "text/csv");
    await expect(page.getByRole("form", { name: "Validar arquivo de importação" }).getByRole("alert")).toContainText(".xlsx");
    await enviar(page, "produtos", "outro.xlsx", Buffer.from(gerarPlanilha([{ nome: "Planilha1", linhas: [["a"]] }, { nome: "Planilha2", linhas: [["b"]] }])));
    await expect(page.getByRole("form", { name: "Validar arquivo de importação" }).getByRole("alert")).toContainText("não foi encontrada");
  });
});

test("Vendedor não acessa a Importação nem o modelo", async ({ page }) => {
  await entrar(page, "vendedor@popo.local");
  await page.goto("/administracao/importacao");
  await expect(page.getByText(/acesso restrito/i).first()).toBeVisible();
  const r = await page.request.get("/administracao/importacao/modelo");
  expect(r.status()).toBe(403);
});
