import { expect, test } from "@playwright/test";
import { COLUNA_EXEMPLO, MODELOS } from "../src/modules/importacao/modelos";
import { gerarPlanilha } from "../src/modules/importacao/xlsx";
import { entrar, sufixo } from "./apoio";

/**
 * Fase 12.1: capturas da central de importação (ambiente LOCAL, dados
 * fictícios). Só roda com E2E_EVIDENCIAS_F12=pasta.
 */
const pasta = process.env.E2E_EVIDENCIAS_F12;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F12 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

function arquivo(modelo: string, linhas: Record<string, string>[]): Buffer {
  const m = MODELOS.find((x) => x.id === modelo)!;
  const cab = [COLUNA_EXEMPLO, ...m.colunas.map((c) => c.rotulo)];
  const dados = linhas.map((l) => ["", ...m.colunas.map((c) => l[c.chave] ?? "")]);
  return Buffer.from(gerarPlanilha([{ nome: m.aba, linhas: [cab, ...dados] }]));
}

test("evidências da Fase 12.1", async ({ page }) => {
  test.setTimeout(180_000);
  // Cabeçalho fixo vira estático para não aparecer no meio da captura de página inteira.
  const foto = async (nome: string) => {
    await page.addStyleTag({ content: "header { position: static !important; }" });
    await page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: true });
  };
  const enviar = async (modelo: string, nome: string, conteudo: Buffer) => {
    await page.goto("/administracao/importacao");
    const form = page.getByRole("form", { name: "Validar arquivo de importação" });
    await form.getByLabel("1. Modelo").selectOption(modelo);
    await form.getByLabel(/2\. Arquivo/).setInputFiles({ name: nome, mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: conteudo });
    await form.getByRole("button", { name: "Validar e ver prévia" }).click();
    await expect(page.getByRole("region", { name: "Prévia da importação" })).toBeVisible();
  };
  await entrar(page, "gestor@popo.local");
  await page.goto("/administracao/importacao");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await foto("01-central-importacao");

  const s = sufixo();
  await enviar("fornecedores", `fornecedores-erros-${s}.xlsx`, arquivo("fornecedores", [
    { codigo: `EVD-A${s}`, nome: "Fornecedor fictício A" },
    { codigo: `EVD-A${s}`, nome: "Linha repetida" },
    { codigo: "fornecedor minusculo", nome: "Código inválido" },
    { codigo: "FORN-ALFA", nome: "Já cadastrado" },
  ]));
  await foto("02-previa-com-erros");

  await enviar("fornecedores", `fornecedores-ok-${s}.xlsx`, arquivo("fornecedores", [
    { codigo: `EVD-B${s}`, nome: "Fornecedor fictício B" },
    { codigo: `EVD-C${s}`, nome: "Fornecedor fictício C" },
    { codigo: "FORN-ALFA", nome: "Já cadastrado" },
  ]));
  await foto("03-previa-pronta-para-confirmar");
  const confirmar = page.getByRole("form", { name: "Confirmar importação" });
  await confirmar.getByRole("checkbox").check();
  await confirmar.getByRole("button", { name: "Gravar 2 registros" }).click();
  await expect(page.getByRole("region", { name: "Prévia da importação" })).toContainText("Importação gravada");
  await foto("04-importacao-gravada-e-historico");
});
