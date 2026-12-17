/**
 * Leitura e geração de planilhas .xlsx sem executar nada do arquivo.
 *
 * Leitura: o .xlsx é um ZIP de XML. Só três partes são lidas (lista de abas,
 * textos compartilhados e a aba pedida); macros (vbaProject.bin) recusam o
 * arquivo; DOCTYPE/ENTITY recusam o XML (proteção contra expansão de entidades);
 * células com fórmula são marcadas e recusadas na validação, nunca calculadas.
 * Números vêm como texto decimal exatamente como gravados no arquivo.
 *
 * Referências de caractere: editores diferentes serializam o mesmo texto de
 * jeitos diferentes. O Excel e o nosso gerador gravam `Código` em UTF-8; o
 * openpyxl grava `C&#243;digo`. As duas formas são XML válido com o mesmo
 * texto, então o leitor decodifica as cinco entidades do XML e as referências
 * numéricas decimais e hexadecimais (em textos e atributos), numa única
 * passagem, sem tocar no conteúdo de CDATA.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { LIMITES } from "./modelos";

export interface Celula {
  /** Texto como aparece (texto) ou número em texto decimal com ponto. */
  valor: string;
  numerica: boolean;
  /** A célula tem formato de porcentagem (o valor numérico é a fração). */
  percentual: boolean;
  formula: boolean;
}

export type LeituraPlanilha =
  | { ok: true; abas: string[]; linhas: Array<Array<Celula | null>> }
  | { ok: false; erro: string };

const CDATA = "__cdata";
const ENTIDADES_XML: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

/** Caractere permitido pelo XML 1.0 (sem NUL, controles e metades de surrogate). */
function caractereXmlValido(cp: number): boolean {
  return cp === 0x9 || cp === 0xa || cp === 0xd || (cp >= 0x20 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff);
}

/**
 * Decodifica `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&#NNN;` e `&#xHHH;`
 * numa só passagem (`&amp;#243;` vira o texto `&#243;`, não `ó`). Referência
 * desconhecida ou para caractere proibido fica como está, para que a validação
 * do cabeçalho a recuse de forma visível em vez de aceitar um texto adulterado.
 */
export function decodificarEntidades(texto: string): string {
  if (!texto.includes("&")) return texto;
  return texto.replace(/&(?:#(\d{1,7})|#x([0-9a-fA-F]{1,6})|(amp|lt|gt|quot|apos));/g, (bruto, dec?: string, hex?: string, nome?: string) => {
    if (nome) return ENTIDADES_XML[nome]!;
    const cp = dec !== undefined ? Number.parseInt(dec, 10) : Number.parseInt(hex!, 16);
    return caractereXmlValido(cp) ? String.fromCodePoint(cp) : bruto;
  });
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  // A decodificação fica a cargo de decodificarEntidades (abaixo): a da
  // biblioteca, nesta configuração, ignora referências numéricas (&#243;).
  processEntities: false,
  htmlEntities: false,
  cdataPropName: CDATA,
  tagValueProcessor: (_nome: string, valor: string) => decodificarEntidades(valor),
  attributeValueProcessor: (_nome: string, valor: string) => decodificarEntidades(valor),
  isArray: (nome) => ["sheet", "si", "r", "row", "c", "numFmt", "xf", "Relationship"].includes(nome),
});

function lerXml(bytes: Uint8Array | undefined): unknown {
  if (!bytes) return null;
  const texto = strFromU8(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(texto)) throw new Error("XML com DOCTYPE não é aceito.");
  return parser.parse(texto);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type No = any;

function textoDe(no: No): string {
  if (no === undefined || no === null) return "";
  if (typeof no === "string") return no;
  if (typeof no === "object") {
    // CDATA (raro em .xlsx) é texto literal: entra sem decodificar entidades.
    const cdata: unknown[] = no[CDATA] === undefined ? [] : [no[CDATA]].flat();
    return ("#text" in no ? String(no["#text"]) : "") + cdata.map((x) => textoDe(x)).join("");
  }
  return "";
}

function textoRico(si: No): string {
  if (si?.t !== undefined) return textoDe(si.t);
  if (Array.isArray(si?.r)) return si.r.map((r: No) => textoDe(r.t)).join("");
  return "";
}

function colunaIndice(ref: string): number {
  const letras = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

const FORMATOS_PERCENTUAIS_NATIVOS = new Set(["9", "10"]);

export function lerPlanilha(bytes: Uint8Array, abaDesejada: string): LeituraPlanilha {
  if (bytes.byteLength === 0) return { ok: false, erro: "Arquivo vazio." };
  if (bytes.byteLength > LIMITES.bytes) return { ok: false, erro: `Arquivo maior que ${LIMITES.bytes / 1024 / 1024} MB.` };
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) {
    return { ok: false, erro: "O arquivo não é uma planilha .xlsx válida." };
  }
  let partes: Record<string, Uint8Array>;
  let descompactado = 0;
  let macros = false;
  try {
    partes = unzipSync(bytes, {
      filter: (f) => {
        if (/vbaProject\.bin$/i.test(f.name)) macros = true;
        const quer = f.name === "xl/workbook.xml" || f.name === "xl/_rels/workbook.xml.rels" || f.name === "xl/sharedStrings.xml" || f.name === "xl/styles.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(f.name);
        if (!quer) return false;
        descompactado += f.originalSize;
        if (f.originalSize > LIMITES.bytesDescompactados || descompactado > LIMITES.bytesDescompactados) throw new Error("grande");
        return true;
      },
    });
  } catch (e) {
    return { ok: false, erro: e instanceof Error && e.message === "grande" ? "Conteúdo descompactado grande demais." : "O arquivo não é uma planilha .xlsx válida." };
  }
  if (macros) return { ok: false, erro: "Planilhas com macros não são aceitas. Salve como .xlsx comum." };

  try {
    const wb: No = lerXml(partes["xl/workbook.xml"]);
    const rels: No = lerXml(partes["xl/_rels/workbook.xml.rels"]);
    const sheets: No[] = wb?.workbook?.sheets?.sheet ?? [];
    if (sheets.length === 0) return { ok: false, erro: "O arquivo não é uma planilha .xlsx válida." };
    const abas = sheets.map((s) => String(s.name));
    const escolhida = sheets.find((s) => String(s.name).trim().toLowerCase() === abaDesejada.trim().toLowerCase()) ?? (sheets.length === 1 ? sheets[0] : null);
    if (!escolhida) return { ok: false, erro: `A aba "${abaDesejada}" não foi encontrada. Abas do arquivo: ${abas.join(", ")}.` };
    const rid = escolhida["r:id"];
    const rel = (rels?.Relationships?.Relationship ?? []).find((r: No) => r.Id === rid);
    const alvo = rel ? `xl/${String(rel.Target).replace(/^\/?xl\//, "")}` : null;
    if (!alvo || !partes[alvo]) return { ok: false, erro: "A aba escolhida não pôde ser lida." };

    const compartilhados: string[] = ((lerXml(partes["xl/sharedStrings.xml"]) as No)?.sst?.si ?? []).map(textoRico);
    const estilos: No = lerXml(partes["xl/styles.xml"]);
    const formatosPct = new Set(FORMATOS_PERCENTUAIS_NATIVOS);
    for (const f of estilos?.styleSheet?.numFmts?.numFmt ?? []) if (String(f.formatCode).includes("%")) formatosPct.add(String(f.numFmtId));
    const xfs: No[] = estilos?.styleSheet?.cellXfs?.xf ?? [];

    const ws: No = lerXml(partes[alvo]);
    const rows: No[] = ws?.worksheet?.sheetData?.row ?? [];
    if (rows.length > LIMITES.linhas + 1) return { ok: false, erro: `A aba tem mais de ${LIMITES.linhas} linhas de dados.` };
    const linhas: Array<Array<Celula | null>> = [];
    for (const row of rows) {
      const n = Number(row.r) - 1;
      if (!Number.isInteger(n) || n < 0 || n > LIMITES.linhas + 1) return { ok: false, erro: "Estrutura de linhas inválida." };
      const linha: Array<Celula | null> = [];
      for (const c of row.c ?? []) {
        const i = colunaIndice(String(c.r ?? ""));
        if (i > 60) continue;
        const formula = c.f !== undefined;
        const t = c.t ?? "n";
        let valor = "";
        let numerica = false;
        if (t === "s") valor = compartilhados[Number(textoDe(c.v))] ?? "";
        else if (t === "inlineStr") valor = textoRico(c.is);
        else if (t === "str" || t === "e") valor = textoDe(c.v);
        else if (t === "b") valor = textoDe(c.v) === "1" ? "sim" : "não";
        else {
          valor = textoDe(c.v);
          numerica = valor !== "";
        }
        const fmt = c.s !== undefined ? String(xfs[Number(c.s)]?.numFmtId ?? "") : "";
        linha[i] = { valor, numerica, percentual: numerica && formatosPct.has(fmt), formula };
      }
      linhas[n] = linha;
    }
    return { ok: true, abas, linhas: Array.from({ length: linhas.length }, (_, i) => linhas[i] ?? []) };
  } catch {
    return { ok: false, erro: "O arquivo não é uma planilha .xlsx válida." };
  }
}

// ---------------------------------------------------------------------------
// Geração do modelo
// ---------------------------------------------------------------------------

export interface AbaGerada {
  nome: string;
  linhas: string[][];
  /** Estilo por linha: 0 normal, 1 cabeçalho, 2 exemplo, 3 título. */
  estilos?: number[];
  larguras?: number[];
  congelarCabecalho?: boolean;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function letra(i: number): string {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function folha(a: AbaGerada): string {
  const cols = a.larguras?.length
    ? `<cols>${a.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const pane = a.congelarCabecalho ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : "";
  const rows = a.linhas
    .map((l, r) => {
      const s = a.estilos?.[r] ?? 0;
      // Todas as células como texto (estilo com formato "@"): o Excel não converte códigos nem datas.
      const cells = l.map((v, c) => `<c r="${letra(c)}${r + 1}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols}<sheetData>${rows}</sheetData></worksheet>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="0"/><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="11"/><color rgb="FF6B7280"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE5EDFF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="49" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/><xf numFmtId="49" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

export function gerarPlanilha(abas: AbaGerada[]): Uint8Array {
  const arquivos: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    ),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(ESTILOS),
  };
  abas.forEach((a, i) => {
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(folha(a));
  });
  return zipSync(arquivos, { level: 6, mtime: new Date("2026-12-16T00:00:00Z") });
}
