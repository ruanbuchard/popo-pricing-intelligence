import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/**
 * Fase 11: capturas das telas novas (ambiente LOCAL, dados fictícios, IA com
 * provedor SIMULADO). Só roda com E2E_EVIDENCIAS_F11=pasta.
 */
const pasta = process.env.E2E_EVIDENCIAS_F11;
test.skip(!pasta, "Defina E2E_EVIDENCIAS_F11 para gerar as capturas.");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const REF = "d0000000-0000-0000-0010-00000000d001";
const MIX = "d0000000-0000-0000-0010-00000000d002";
const CAMPANHA = "d0000000-0000-0000-0014-00000000f001";
const TESTADOR = "d0000000-0000-0000-0014-00000000f002";
const SISTEMA = "d0000000-0000-0000-0014-00000000f003";

test("evidências da Fase 11", async ({ page }) => {
  test.setTimeout(240_000);
  const foto = (nome: string, inteira = true) => page.screenshot({ path: `${pasta}/${nome}.png`, fullPage: inteira });
  const ir = async (url: string) => {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  };
  await entrar(page, "gestor@popo.local");

  await ir(`/inteligencia/dre?projecao=${REF}#alavancagem`);
  await foto("01-dre-gao-referencia");
  await ir(`/inteligencia/dre?projecao=${MIX}`);
  await foto("02-dre-composicao-fecha-ao-centavo");
  await ir(`/inteligencia/dre?projecao=${REF}&novo=composicao#cadastro-projecoes`);
  await foto("03-dre-cadastro-projecao-composicao");
  await ir("/cadastros/custos#evolucao-custos");
  await foto("04-historico-custos-evolucao");
  await ir(`/inteligencia/rentabilidade?projecao=${REF}`);
  await foto("05-rentabilidade-referencia");
  await ir(`/inteligencia/rentabilidade?projecao=${REF}&novo=detalhado#capital`);
  await foto("06-rentabilidade-cadastro-capital");
  await ir(`/inteligencia/investimentos?projeto=${CAMPANHA}`);
  await foto("07-investimento-cenario-obrigatorio");
  await ir(`/inteligencia/investimentos?projeto=${SISTEMA}`);
  await foto("08-investimento-vpl-negativo");
  await ir(`/inteligencia/investimentos?projeto=${CAMPANHA}&s_ben=-20#sensibilidade`);
  await foto("09-investimento-sensibilidade");
  await ir(`/inteligencia/investimentos?projeto=${CAMPANHA}&comparar=${CAMPANHA}&comparar=${TESTADOR}&comparar=${SISTEMA}#comparacao`);
  await foto("10-investimentos-comparacao");
  await page.getByRole("button", { name: "Interpretar o investimento com IA" }).click();
  await expect(page.getByLabel("Análise gerada por IA")).toContainText("Resposta simulada", { timeout: 20_000 });
  await foto("11-analista-investimentos-simulado");
  await ir("/inteligencia/analista-ia");
  await foto("12-analista-ia-contextos", false);
});
