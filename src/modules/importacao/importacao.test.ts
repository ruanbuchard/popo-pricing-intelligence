import { readFileSync } from "node:fs";
import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { COLUNA_EXEMPLO, LIMITES, MODELOS, modeloPorId } from "./modelos";
import { gerarModeloImportacao } from "./planilha-modelo";
import { type Contexto, lerCelula, validarImportacao } from "./validacao";
import { type Celula, decodificarEntidades, gerarPlanilha, lerPlanilha } from "./xlsx";

const t = (valor: string): Celula => ({ valor, numerica: false, percentual: false, formula: false });
const n = (valor: string, percentual = false): Celula => ({ valor, numerica: true, percentual, formula: false });
const vazio: Contexto = { fornecedores: new Set(["FORN-A"]), produtos: new Set(["BAT-60"]), existentes: [] };
const cab = (id: string) => [t(COLUNA_EXEMPLO), ...modeloPorId(id)!.colunas.map((c) => t(`${c.rotulo}${c.obrigatorio ? " *" : ""}`))];
const linha = (id: string, v: Record<string, Celula | string>) => [t(""), ...modeloPorId(id)!.colunas.map((c) => { const x = v[c.chave]; return typeof x === "string" ? t(x) : (x ?? t("")); })];
const QUAL = { status_dado: "ficticia", origem: "Teste", data_referencia: "15/12/2026", responsavel: "Teste" };

describe("modelo Excel", () => {
  it("gera um .xlsx com Instruções, Campos e uma aba por modelo, e o leitor o lê de volta", () => {
    const bytes = gerarModeloImportacao();
    for (const m of MODELOS) {
      const l = lerPlanilha(bytes, m.aba);
      expect(l.ok, m.aba).toBe(true);
      if (!l.ok) continue;
      expect(l.abas.slice(0, 2)).toEqual(["Instruções", "Campos"]);
      expect(l.linhas[1]![0]!.valor).toBe("EXEMPLO FICTÍCIO");
    }
  });

  it("o próprio modelo, sem preencher, não grava nada: só há linhas de exemplo", () => {
    const l = lerPlanilha(gerarModeloImportacao(), "Fornecedores");
    if (!l.ok) throw new Error(l.erro);
    const p = validarImportacao(modeloPorId("fornecedores")!, l.linhas, vazio);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.erro).toContain("Nenhuma linha de dados");
  });

  it("os exemplos de todas as abas importáveis são válidos (exceto referências que não existem)", () => {
    for (const m of MODELOS.filter((x) => x.importavel)) {
      for (const c of m.colunas) expect(lerCelula(c, t(c.exemplo)).ok, `${m.aba} / ${c.rotulo}`).toBe(true);
    }
  });
});

describe("arquivos inválidos e segurança", () => {
  it("recusa arquivo vazio, que não é ZIP, grande demais ou com macros", () => {
    expect(lerPlanilha(new Uint8Array(), "X")).toEqual({ ok: false, erro: "Arquivo vazio." });
    expect(lerPlanilha(strToU8("codigo;nome\nA;B"), "X").ok).toBe(false);
    const grande = new Uint8Array(LIMITES.bytes + 1);
    grande.set([0x50, 0x4b, 0x03, 0x04]);
    expect(lerPlanilha(grande, "X")).toMatchObject({ ok: false });
    const comMacro = zipSync({ ...descompactar(gerarModeloImportacao()), "xl/vbaProject.bin": new Uint8Array([1, 2, 3]) });
    expect(lerPlanilha(comMacro, "Fornecedores")).toEqual({ ok: false, erro: "Planilhas com macros não são aceitas. Salve como .xlsx comum." });
  });

  it("recusa XML com DOCTYPE (expansão de entidades)", () => {
    const partes = descompactar(gerarPlanilha([{ nome: "A", linhas: [["x"]] }]));
    partes["xl/worksheets/sheet1.xml"] = strToU8('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet><sheetData/></worksheet>');
    expect(lerPlanilha(zipSync(partes), "A").ok).toBe(false);
  });

  it("aba inexistente é informada com a lista de abas", () => {
    const r = lerPlanilha(gerarPlanilha([{ nome: "Outra", linhas: [["x"]] }, { nome: "Mais", linhas: [["y"]] }]), "Fornecedores");
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.erro).toContain("Outra, Mais");
  });

  it("célula com fórmula é recusada e nunca calculada", () => {
    const xml = '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Preço</t></is></c></row><row r="2"><c r="A2"><f>1+1</f><v>2</v></c></row></sheetData></worksheet>';
    const partes = descompactar(gerarPlanilha([{ nome: "A", linhas: [["x"]] }]));
    partes["xl/worksheets/sheet1.xml"] = strToU8(xml);
    const r = lerPlanilha(zipSync(partes), "A");
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas[1]![0]!.formula).toBe(true);
    const preco = modeloPorId("precos_tabela")!.colunas.find((c) => c.chave === "preco")!;
    expect(lerCelula(preco, r.linhas[1]![0])).toMatchObject({ ok: false });
  });
});

describe("validação dos registros", () => {
  it("campos obrigatórios, tipos, datas, percentuais e negativos", () => {
    const m = modeloPorId("despesas_variaveis")!;
    const p = validarImportacao(m, [
      cab("despesas_variaveis"),
      linha("despesas_variaveis", { nome: "Comissão", taxa: "3,5", vigencia_inicio: "01/01/2027", ...QUAL }),
      linha("despesas_variaveis", { nome: "", taxa: "3,5", vigencia_inicio: "01/01/2027", ...QUAL }),
      linha("despesas_variaveis", { nome: "Frete venda", taxa: "abc", vigencia_inicio: "31/02/2027", ...QUAL }),
      linha("despesas_variaveis", { nome: "Negativa", taxa: "-1", vigencia_inicio: "01/01/2027", ...QUAL }),
      linha("despesas_variaveis", { nome: "Cem", taxa: "100", vigencia_inicio: "01/01/2027", ...QUAL }),
    ], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]).toMatchObject({ acao: "novo", dados: { taxa: "0.035", vigencia_inicio: "2027-01-01", status_dado: "ficticia" } });
    expect(p.linhas[1]!.mensagens.join()).toContain("Nome: obrigatório");
    expect(p.linhas[2]!.mensagens.join()).toContain("número inválido");
    expect(p.linhas[2]!.mensagens.join()).toContain("data inválida");
    expect(p.linhas[3]!.mensagens.join()).toContain("não pode ser negativo");
    expect(p.linhas[4]!.mensagens.join()).toContain("menor que 100%");
    expect(p).toMatchObject({ total: 5, novos: 1, erros: 4 });
  });

  it("percentual: célula numérica comum é lida em pontos percentuais; com formato % é a fração", () => {
    const c = modeloPorId("tributos_venda")!.colunas.find((x) => x.chave === "taxa")!;
    expect(lerCelula(c, n("6"))).toEqual({ ok: true, valor: "0.06" });
    expect(lerCelula(c, n("0.06", true))).toEqual({ ok: true, valor: "0.06" });
    expect(lerCelula(c, t("6,25%"))).toEqual({ ok: true, valor: "0.0625" });
  });

  it("F12-R02: as quatro formas de 5,5% viram a mesma fração, e o ambíguo é recusado", () => {
    const c = modeloPorId("despesas_variaveis")!.colunas.find((x) => x.tipo === "percentual")!;
    const esperado = { ok: true, valor: "0.055" };
    expect(lerCelula(c, n("5.5"))).toEqual(esperado); // número decimal 5,5
    expect(lerCelula(c, n("0.055", true))).toEqual(esperado); // célula formatada 5,50%
    expect(lerCelula(c, t("5,5"))).toEqual(esperado); // texto 5,5
    expect(lerCelula(c, t("5,5%"))).toEqual(esperado); // texto 5,5%
    expect(lerCelula(c, t("5,5 %"))).toEqual(esperado);
    expect(lerCelula(c, t("0,99"))).toEqual({ ok: true, valor: "0.0099" }); // 0,99% legítimo, digitado como texto
    // Nunca 5,50% vira 0,055% em silêncio: número comum entre 0 e 1 é ambíguo.
    const amb = lerCelula(c, n("0.055"));
    expect(amb).toMatchObject({ ok: false });
    expect(amb.ok ? "" : amb.erro).toMatch(/ambíguo/);
    // Célula formatada como % com o número já em pontos (550%) é recusada com explicação.
    const fmt = lerCelula(c, n("5.5", true));
    expect(fmt.ok ? "" : fmt.erro).toMatch(/550%/);
    // Formatos incompatíveis.
    expect(lerCelula(c, t("5.5"))).toMatchObject({ ok: false });
    expect(lerCelula(c, t("5,5 por cento"))).toMatchObject({ ok: false });
    expect(lerCelula(c, t("%"))).toMatchObject({ ok: false });
  });

  it("referência a bateria ou fornecedor inativo é erro na prévia", () => {
    const m = modeloPorId("custos_reposicao")!;
    const cab = m.colunas.map((c) => c.rotulo);
    const linha = (prod: string, forn: string) => m.colunas.map((c) => t(c.chave === "produto_codigo" ? prod : c.chave === "fornecedor_codigo" ? forn : c.exemplo));
    const ctx = { fornecedores: new Set(["F-ATIVO", "F-INATIVO"]), produtos: new Set(["P-ATIVA", "P-INATIVA"]), existentes: [], inativos: { fornecedores: new Set(["F-INATIVO"]), produtos: new Set(["P-INATIVA"]) } };
    const p = validarImportacao(m, [cab.map(t), linha("P-ATIVA", "F-ATIVO"), linha("P-INATIVA", "F-ATIVO"), linha("P-ATIVA", "F-INATIVO")], ctx);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas.map((l) => l.acao)).toEqual(["novo", "erro", "erro"]);
    expect(p.linhas[1].mensagens.join(" ")).toMatch(/inativa/);
    expect(p.linhas[2].mensagens.join(" ")).toMatch(/inativo/);
  });

  it("precisão decimal: valores passam por Decimal.js sem arredondar", () => {
    const c = modeloPorId("precos_tabela")!.colunas.find((x) => x.chave === "preco")!;
    expect(lerCelula(c, n("0.1"))).toEqual({ ok: true, valor: "0.1" });
    expect(lerCelula(c, t("1.234,5678"))).toEqual({ ok: true, valor: "1234.5678" });
    expect(lerCelula(c, t("1,23456"))).toMatchObject({ ok: false });
    expect(lerCelula(c, n("1E-3"))).toEqual({ ok: true, valor: "0.001" });
  });

  it("data como número serial do Excel", () => {
    const c = modeloPorId("precos_tabela")!.colunas.find((x) => x.chave === "vigencia_inicio")!;
    expect(lerCelula(c, n("46388"))).toEqual({ ok: true, valor: "2027-01-01" });
  });

  it("ausente nunca vira zero: valor vazio exige qualidade pendente, e pendente exige valor vazio", () => {
    const p = validarImportacao(modeloPorId("precos_tabela")!, [
      cab("precos_tabela"),
      linha("precos_tabela", { produto_codigo: "BAT-60", preco: "", vigencia_inicio: "01/01/2027", ...QUAL }),
      linha("precos_tabela", { produto_codigo: "BAT-60", preco: "", vigencia_inicio: "01/01/2028", ...QUAL, status_dado: "pendente" }),
      linha("precos_tabela", { produto_codigo: "BAT-60", preco: "500", vigencia_inicio: "01/01/2029", ...QUAL, status_dado: "pendente" }),
    ], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]!.mensagens.join()).toContain("ausente nunca vira zero");
    expect(p.linhas[1]).toMatchObject({ acao: "novo", dados: { preco: null, status_dado: "pendente" } });
    expect(p.linhas[2]!.mensagens.join()).toContain("Dado pendente fica sem valor");
  });

  it("relacionamentos: bateria e fornecedor precisam existir", () => {
    const p = validarImportacao(modeloPorId("custos_reposicao")!, [
      cab("custos_reposicao"),
      linha("custos_reposicao", { produto_codigo: "NAO-EXISTE", fornecedor_codigo: "FORN-X", vigencia_inicio: "01/01/2027", custo_unitario: "370", ...QUAL }),
    ], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]!.mensagens).toEqual(expect.arrayContaining(["Bateria NAO-EXISTE não está cadastrada.", "Fornecedor FORN-X não está cadastrado."]));
  });

  it("custo efetivo: soma dos componentes calculada pelo servidor e conferida quando informada", () => {
    const base = { produto_codigo: "BAT-60", vigencia_inicio: "01/01/2027", ...QUAL, valor_mercadoria: "350", frete: "8", seguro: "5", tributos_nao_recuperaveis: "2", desconto_fornecedor: "10" };
    const p = validarImportacao(modeloPorId("custos_aquisicao")!, [
      cab("custos_aquisicao"),
      linha("custos_aquisicao", base),
      linha("custos_aquisicao", { ...base, vigencia_inicio: "01/02/2027", custo_unitario: "360" }),
      linha("custos_aquisicao", { ...base, vigencia_inicio: "01/03/2027", valor_mercadoria: "" }),
    ], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]).toMatchObject({ acao: "novo", dados: { custo_unitario: "355" } });
    expect(p.linhas[1]!.mensagens.join()).toContain("diferente da soma");
    expect(p.linhas[2]!.mensagens.join()).toContain("valor da mercadoria");
  });

  it("colunas obrigatórias ausentes e colunas desconhecidas", () => {
    const m = modeloPorId("fornecedores")!;
    expect(validarImportacao(m, [[t("Código")], [t("X1")]], vazio)).toMatchObject({ ok: false, erro: expect.stringContaining("Nome") });
    const p = validarImportacao(m, [[...cab("fornecedores"), t("CPF do cliente")], linha("fornecedores", { codigo: "FORN-B", nome: "Fornecedor B" })], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.avisos.join()).toContain("CPF do cliente");
  });
});

describe("duplicidades e registros existentes", () => {
  it("duplicadas no arquivo são recusadas nas duas linhas", () => {
    const p = validarImportacao(modeloPorId("fornecedores")!, [
      cab("fornecedores"),
      linha("fornecedores", { codigo: "FORN-B", nome: "Um" }),
      linha("fornecedores", { codigo: "FORN-B", nome: "Dois" }),
    ], vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas.map((l) => l.acao)).toEqual(["erro", "erro"]);
    expect(p.linhas[0]!.mensagens.join()).toContain("linha 3");
  });

  it("cadastro existente não é alterado", () => {
    const p = validarImportacao(modeloPorId("fornecedores")!, [cab("fornecedores"), linha("fornecedores", { codigo: "FORN-A", nome: "Outro nome" })], { ...vazio, existentes: [{ chave: "FORN-A" }] });
    expect(p).toMatchObject({ ok: true, novos: 0, existentes: 1 });
  });

  it("vigência: igual é existente; sobreposta é erro (não encerra vigência sozinha)", () => {
    const ctx: Contexto = { ...vazio, existentes: [{ chave: "BAT-60", inicio: "2026-01-01", fim: null, valor: "599" }] };
    const p = validarImportacao(modeloPorId("precos_tabela")!, [
      cab("precos_tabela"),
      linha("precos_tabela", { produto_codigo: "BAT-60", preco: "599,00", vigencia_inicio: "01/01/2026", ...QUAL }),
      linha("precos_tabela", { produto_codigo: "BAT-60", preco: "649,00", vigencia_inicio: "01/01/2027", ...QUAL }),
    ], ctx);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]!.acao).toBe("existente");
    expect(p.linhas[1]!.acao).toBe("erro");
    expect(p.linhas[1]!.mensagens.join()).toContain("Sobrepõe a vigência");
  });

  it("custo na mesma vigência com outro valor é erro; com o mesmo valor é existente", () => {
    const ctx: Contexto = { ...vazio, existentes: [{ chave: "BAT-60", inicio: "2027-01-01", valor: "370.0000" }] };
    const p = validarImportacao(modeloPorId("custos_reposicao")!, [
      cab("custos_reposicao"),
      linha("custos_reposicao", { produto_codigo: "BAT-60", vigencia_inicio: "01/01/2027", custo_unitario: "370", ...QUAL }),
      linha("custos_reposicao", { produto_codigo: "BAT-60", vigencia_inicio: "01/01/2027", custo_unitario: "380", ...QUAL }),
    ], ctx);
    if (!p.ok) throw new Error(p.erro);
    expect(p.linhas[0]!.acao).toBe("existente");
    expect(p.linhas[1]!.acao).toBe("erro");
    expect(p.linhas[1]!.mensagens.join()).toContain("outro valor");
  });

  it("linha de exemplo é ignorada", () => {
    const ex = linha("fornecedores", { codigo: "EX-FORN", nome: "Exemplo" });
    ex[0] = t("EXEMPLO FICTÍCIO");
    const p = validarImportacao(modeloPorId("fornecedores")!, [cab("fornecedores"), ex, linha("fornecedores", { codigo: "FORN-C", nome: "C" + "c" })], vazio);
    expect(p).toMatchObject({ ok: true, exemplos: 1, novos: 1, total: 1 });
  });
});

// QA-01 (validação independente rc.4): o mesmo texto pode vir serializado de
// formas diferentes conforme o editor que salvou o arquivo.
describe("compatibilidade entre editores (QA-01)", () => {
  const fixture = (nome: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${nome}`, import.meta.url)));
  const fornecedores = modeloPorId("fornecedores")!;

  it("decodifica entidades do XML e referências numéricas decimais e hexadecimais numa só passagem", () => {
    expect(decodificarEntidades("C&#243;digo *")).toBe("Código *");
    expect(decodificarEntidades("C&#xF3;digo &#xf3;")).toBe("Código ó");
    expect(decodificarEntidades("Observa&#231;&#245;es")).toBe("Observações");
    expect(decodificarEntidades("&lt;b&gt; &amp; &quot;x&quot; &apos;y&apos;")).toBe(`<b> & "x" 'y'`);
    expect(decodificarEntidades("&#128267; bateria")).toBe("🔋 bateria");
    // &amp;#243; é o texto literal "&#243;", não "ó" (sem decodificação dupla).
    expect(decodificarEntidades("&amp;#243;")).toBe("&#243;");
    // Referência a caractere proibido ou desconhecida fica como está.
    expect(decodificarEntidades("a&#0;b &#xD800; &#1114112; &nbsp;")).toBe("a&#0;b &#xD800; &#1114112; &nbsp;");
    expect(decodificarEntidades("sem entidades")).toBe("sem entidades");
  });

  it("cabeçalho acentuado com asterisco gravado como &#243; (texto embutido) é reconhecido", () => {
    const partes = descompactar(gerarPlanilha([{ nome: "Fornecedores", linhas: [["x"]] }]));
    partes["xl/worksheets/sheet1.xml"] = strToU8(
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
        '<row r="1"><c r="A1" t="inlineStr"><is><t>Linha de exemplo (deixe vazio)</t></is></c><c r="B1" t="inlineStr"><is><t>C&#243;digo *</t></is></c><c r="C1" t="inlineStr"><is><t xml:space="preserve">Nome *</t></is></c><c r="D1" t="inlineStr"><is><t>Contato</t></is></c><c r="E1" t="inlineStr"><is><t>Observa&#xE7;&#xF5;es</t></is></c></row>' +
        '<row r="2"><c r="B2" t="inlineStr"><is><t>F-1</t></is></c><c r="C2" t="inlineStr"><is><t>Fornecedor &amp; Filhos fict&#237;cio</t></is></c></row>' +
        "</sheetData></worksheet>",
    );
    const r = lerPlanilha(zipSync(partes), "Fornecedores");
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas[0]!.map((c) => c?.valor)).toEqual(["Linha de exemplo (deixe vazio)", "Código *", "Nome *", "Contato", "Observações"]);
    expect(r.linhas[1]![2]!.valor).toBe("Fornecedor & Filhos fictício");
    const p = validarImportacao(fornecedores, r.linhas, vazio);
    expect(p).toMatchObject({ ok: true, novos: 1, erros: 0 });
  });

  it("textos compartilhados, texto rico, CDATA e nome de aba com referências numéricas", () => {
    const partes = descompactar(gerarPlanilha([{ nome: "X", linhas: [["x"]] }]));
    const wb = strFromBytes(partes["xl/workbook.xml"]!).replace('name="X"', 'name="Despesas vari&#225;veis (%)"');
    partes["xl/workbook.xml"] = strToU8(wb);
    partes["xl/sharedStrings.xml"] = strToU8(
      '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="3" uniqueCount="3">' +
        "<si><t>C&#243;digo *</t></si>" +
        "<si><r><t>Obse</t></r><r><rPr><b/></rPr><t>rva&#231;&#245;es</t></r></si>" +
        "<si><t><![CDATA[&#243; literal]]></t></si>" +
        "</sst>",
    );
    partes["xl/worksheets/sheet1.xml"] = strToU8(
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row></sheetData></worksheet>',
    );
    const r = lerPlanilha(zipSync(partes), "Despesas variáveis (%)");
    if (!r.ok) throw new Error(r.erro);
    expect(r.abas).toEqual(["Despesas variáveis (%)"]);
    expect(r.linhas[0]!.map((c) => c?.valor)).toEqual(["Código *", "Observações", "&#243; literal"]);
  });

  it("a validação do cabeçalho continua exigente: entidade que não decodifica ou nome errado é recusado", () => {
    const comCabecalho = (codigo: string) => {
      const partes = descompactar(gerarPlanilha([{ nome: "Fornecedores", linhas: [["x"]] }]));
      partes["xl/worksheets/sheet1.xml"] = strToU8(
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>${codigo}</t></is></c><c r="B1" t="inlineStr"><is><t>Nome *</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>F-1</t></is></c><c r="B2" t="inlineStr"><is><t>F</t></is></c></row></sheetData></worksheet>`,
      );
      const r = lerPlanilha(zipSync(partes), "Fornecedores");
      if (!r.ok) throw new Error(r.erro);
      return validarImportacao(fornecedores, r.linhas, vazio);
    };
    expect(comCabecalho("C&#243;digo *")).toMatchObject({ ok: true });
    expect(comCabecalho("C&amp;#243;digo *")).toEqual({ ok: false, erro: "Faltam colunas obrigatórias do modelo: Código. Baixe o modelo atualizado." });
    expect(comCabecalho("C&#0;digo *")).toMatchObject({ ok: false });
    expect(comCabecalho("C&#243;dig *")).toMatchObject({ ok: false });
  });

  it.each([
    ["modelo oficial salvo pelo openpyxl (texto embutido com &#243;)", "modelo-salvo-openpyxl.xlsx"],
    ["modelo oficial salvo pelo LibreOffice (textos compartilhados)", "modelo-salvo-libreoffice.xlsx"],
  ])("%s: abas, cabeçalhos e linhas novas são lidos", (_rotulo, arquivo) => {
    const bytes = fixture(arquivo);
    for (const m of MODELOS) {
      const l = lerPlanilha(bytes, m.aba);
      if (!l.ok) throw new Error(`${m.aba}: ${l.erro}`);
      expect(l.abas.slice(0, 2), m.aba).toEqual(["Instruções", "Campos"]);
      expect(l.linhas[1]![0]!.valor, m.aba).toBe("EXEMPLO FICTÍCIO");
    }
    const l = lerPlanilha(bytes, "Fornecedores");
    if (!l.ok) throw new Error(l.erro);
    const p = validarImportacao(fornecedores, l.linhas, vazio);
    if (!p.ok) throw new Error(p.erro);
    expect(p).toMatchObject({ novos: 2, erros: 0, exemplos: 1 });
    expect(p.avisos).toEqual([]);
  });
});

function strFromBytes(b: Uint8Array): string {
  return new TextDecoder().decode(b);
}

function descompactar(bytes: Uint8Array): Record<string, Uint8Array> {
  return unzipSync(bytes);
}
