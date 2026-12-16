/**
 * Fase 12.1: validação linha a linha de um arquivo de importação. Função pura:
 * recebe as células lidas e o que já existe no banco e devolve a prévia.
 * Nada é gravado aqui. Ausente nunca vira zero; nada é inventado; fórmulas
 * são recusadas; valores financeiros passam só por Decimal.js.
 */
import Decimal from "decimal.js";
import { lerNumeroBR } from "@/modules/cadastros/validacao";
import { COLUNA_EXEMPLO, type Coluna, type Modelo, type ModeloImportavel } from "./modelos";
import type { Celula } from "./xlsx";

export type Acao = "novo" | "existente" | "erro" | "exemplo";

export interface LinhaValidada {
  /** Número da linha no Excel. */
  linha: number;
  acao: Acao;
  chave: string;
  dados: Record<string, string | null>;
  mensagens: string[];
}

/** Registro já gravado, para reconhecer existentes e sobreposição de vigência. */
export interface Existente {
  chave: string;
  inicio?: string | null;
  fim?: string | null;
  /** Valor principal em texto decimal (ou null se pendente). */
  valor?: string | null;
}

export interface Contexto {
  fornecedores: ReadonlySet<string>;
  produtos: ReadonlySet<string>;
  existentes: readonly Existente[];
  /** Códigos cadastrados, mas inativos: não podem receber registros importados. */
  inativos?: { fornecedores: ReadonlySet<string>; produtos: ReadonlySet<string> };
}

export type Previa =
  | { ok: true; linhas: LinhaValidada[]; avisos: string[]; total: number; novos: number; existentes: number; erros: number; exemplos: number }
  | { ok: false; erro: string };

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const CODIGO = /^[A-Z0-9][A-Z0-9_-]{1,19}$/;
const VALOR_PRINCIPAL: Partial<Record<ModeloImportavel, string>> = {
  custos_aquisicao: "custo_unitario",
  custos_reposicao: "custo_unitario",
  precos_tabela: "preco",
  despesas_fixas: "valor_mensal",
  despesas_variaveis: "taxa",
  despesas_variaveis_unitarias: "valor_unitario",
  tributos_venda: "taxa",
};
const COMPONENTES_SOMA = ["valor_mercadoria", "frete", "seguro", "tributos_nao_recuperaveis", "outras_despesas_aquisicao"] as const;
const COMPONENTES_SUBTRAI = ["desconto_fornecedor", "bonificacao", "creditos_recuperaveis"] as const;

function casasDecimais(d: Decimal): number {
  return Math.max(0, d.decimalPlaces());
}

/** Data serial do Excel (sistema 1900) para AAAA-MM-DD. */
function dataSerial(valor: string): string | null {
  const n = new Decimal(valor);
  if (!n.isInteger() || n.lt(61) || n.gt(2958465)) return null;
  const ms = Date.UTC(1899, 11, 30) + n.toNumber() * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function dataValida(iso: string): boolean {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a!, m! - 1, d!));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d && a! >= 1900 && a! <= 2100;
}

type Lido = { ok: true; valor: string | null } | { ok: false; erro: string };

export function lerCelula(c: Coluna, cel: Celula | null | undefined): Lido {
  if (cel?.formula) return { ok: false, erro: `${c.rotulo}: fórmula não é aceita (o sistema não calcula fórmulas do arquivo). Digite o valor.` };
  const bruto = (cel?.valor ?? "").trim();
  if (bruto === "") return c.obrigatorio ? { ok: false, erro: `${c.rotulo}: obrigatório.` } : { ok: true, valor: null };

  switch (c.tipo) {
    case "codigo":
      return CODIGO.test(bruto) ? { ok: true, valor: bruto } : { ok: false, erro: `${c.rotulo}: use 2 a 20 letras MAIÚSCULAS, números, - ou _ (recebido "${bruto.slice(0, 30)}").` };
    case "texto":
      if (bruto.length > (c.max ?? 200)) return { ok: false, erro: `${c.rotulo}: no máximo ${c.max ?? 200} caracteres.` };
      if (c.obrigatorio && bruto.length < 2) return { ok: false, erro: `${c.rotulo}: pelo menos 2 caracteres.` };
      return { ok: true, valor: bruto };
    case "opcao": {
      const v = normalizar(bruto).replace(/ /g, "_");
      return c.opcoes?.includes(v) ? { ok: true, valor: v } : { ok: false, erro: `${c.rotulo}: use ${c.opcoes?.join(", ")}.` };
    }
    case "simnao": {
      const v = normalizar(bruto);
      if (["sim", "s", "true", "verdadeiro"].includes(v)) return { ok: true, valor: "true" };
      if (["nao", "n", "false", "falso"].includes(v)) return { ok: true, valor: "false" };
      return { ok: false, erro: `${c.rotulo}: use sim ou não.` };
    }
    case "qualidade": {
      const v = normalizar(bruto);
      return ["confirmada", "estimada", "ficticia", "pendente"].includes(v) ? { ok: true, valor: v } : { ok: false, erro: `${c.rotulo}: use confirmada, estimada, ficticia ou pendente.` };
    }
    case "data": {
      let iso: string | null = null;
      if (cel?.numerica) iso = dataSerial(bruto);
      else {
        const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(bruto);
        if (br) iso = `${br[3]}-${br[2]}-${br[1]}`;
        else if (/^\d{4}-\d{2}-\d{2}$/.test(bruto)) iso = bruto;
      }
      return iso && dataValida(iso) ? { ok: true, valor: iso } : { ok: false, erro: `${c.rotulo}: data inválida; use DD/MM/AAAA.` };
    }
    case "inteiro":
    case "decimal":
    case "moeda":
    case "percentual": {
      let d: Decimal;
      if (cel?.numerica) {
        try {
          d = new Decimal(bruto);
        } catch {
          return { ok: false, erro: `${c.rotulo}: número inválido.` };
        }
        // Célula com formato de porcentagem guarda a fração (0,055 = 5,5%).
        // F12-R02: número comum entre 0 e 1 é ambíguo (fração ou pontos
        // percentuais?) e é recusado em vez de virar 0,055% em silêncio.
        if (c.tipo === "percentual" && !cel.percentual) {
          if (d.gt(0) && d.lt(1))
            return {
              ok: false,
              erro: `${c.rotulo}: o número ${d.toFixed().replace(".", ",")} é ambíguo (fração ou %?). Digite em pontos percentuais como texto (ex.: 5,5 ou 0,99), escreva com % (5,5%) ou formate a célula como Porcentagem.`,
            };
          d = d.div(100);
        }
      } else {
        const l = lerNumeroBR(bruto);
        if (!l.ok || l.valor === null) return { ok: false, erro: `${c.rotulo}: número inválido; use vírgula para decimais (ex.: 1.234,56).` };
        d = new Decimal(l.valor);
        if (c.tipo === "percentual") d = d.div(100);
      }
      if (!d.isFinite()) return { ok: false, erro: `${c.rotulo}: número inválido.` };
      if (d.isNegative()) return { ok: false, erro: `${c.rotulo}: não pode ser negativo.` };
      if (d.isZero() && !c.aceitaZero) return { ok: false, erro: `${c.rotulo}: precisa ser maior que zero.` };
      if (c.tipo === "inteiro" && !d.isInteger()) return { ok: false, erro: `${c.rotulo}: use um número inteiro.` };
      if (c.tipo === "percentual") {
        if (d.gte(1)) return { ok: false, erro: `${c.rotulo}: precisa ser menor que 100% (recebido ${d.times(100).toFixed().replace(".", ",")}%). Confira se a célula não está formatada como Porcentagem com o número já em %.` };
        if (casasDecimais(d) > 6) return { ok: false, erro: `${c.rotulo}: no máximo 4 casas decimais no percentual.` };
      } else if (casasDecimais(d) > (c.casas ?? 4)) return { ok: false, erro: `${c.rotulo}: no máximo ${c.casas ?? 4} casas decimais.` };
      if (d.abs().gte("1e10")) return { ok: false, erro: `${c.rotulo}: valor grande demais.` };
      return { ok: true, valor: d.toFixed() };
    }
  }
}

function chaveDe(modelo: ModeloImportavel, d: Record<string, string | null>): string {
  switch (modelo) {
    case "fornecedores":
    case "produtos":
      return d.codigo ?? "";
    case "custos_aquisicao":
    case "custos_reposicao":
    case "precos_tabela":
      return d.produto_codigo ?? "";
    case "despesas_fixas":
      return d.categoria ?? "";
    default:
      return d.nome ?? "";
  }
}

const sobrepoe = (a0: string, a1: string | null | undefined, b0: string, b1: string | null | undefined) => a0 <= (b1 ?? "9999-12-31") && b0 <= (a1 ?? "9999-12-31");
const brData = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "sem fim");

export function validarImportacao(modelo: Modelo & { id: ModeloImportavel }, linhas: ReadonlyArray<ReadonlyArray<Celula | null>>, ctx: Contexto): Previa {
  // O modelo marca obrigatórios com " *"; a marca não faz parte do nome.
  const cabecalho = (linhas[0] ?? []).map((c) => normalizar((c?.valor ?? "").replace(/\s*\*\s*$/, "")));
  if (cabecalho.every((h) => h === "")) return { ok: false, erro: "A primeira linha precisa ter os cabeçalhos do modelo." };
  const avisos: string[] = [];
  const indice = new Map<string, number>();
  const conhecidos = new Map<string, string>([[normalizar(COLUNA_EXEMPLO), "__exemplo"]]);
  for (const c of modelo.colunas) {
    conhecidos.set(normalizar(c.rotulo), c.chave);
    conhecidos.set(normalizar(c.chave), c.chave);
  }
  cabecalho.forEach((h, i) => {
    if (h === "") return;
    const chave = conhecidos.get(h);
    if (!chave) {
      avisos.push(`Coluna "${linhas[0]![i]?.valor}" não faz parte do modelo e foi ignorada.`);
      return;
    }
    if (indice.has(chave)) avisos.push(`Coluna "${linhas[0]![i]?.valor}" repetida: vale a primeira.`);
    else indice.set(chave, i);
  });
  const faltam = modelo.colunas.filter((c) => c.obrigatorio && !indice.has(c.chave)).map((c) => c.rotulo);
  if (faltam.length) return { ok: false, erro: `Faltam colunas obrigatórias do modelo: ${faltam.join(", ")}. Baixe o modelo atualizado.` };

  const resultado: LinhaValidada[] = [];
  for (let r = 1; r < linhas.length; r++) {
    const linha = linhas[r] ?? [];
    if (linha.every((c) => !c || c.valor.trim() === "")) continue;
    const marcaExemplo = indice.has("__exemplo") ? normalizar(linha[indice.get("__exemplo")!]?.valor ?? "") : "";
    if (marcaExemplo !== "") {
      resultado.push({ linha: r + 1, acao: "exemplo", chave: "", dados: {}, mensagens: ["Linha de exemplo: ignorada."] });
      continue;
    }
    const dados: Record<string, string | null> = {};
    const mensagens: string[] = [];
    for (const c of modelo.colunas) {
      const l = lerCelula(c, indice.has(c.chave) ? linha[indice.get(c.chave)!] : null);
      if (l.ok) dados[c.chave] = l.valor;
      else mensagens.push(l.erro);
    }

    // Regras de negócio que dependem de mais de um campo.
    const principal = VALOR_PRINCIPAL[modelo.id];
    if (principal && dados.status_dado !== undefined && mensagens.length === 0) {
      if (modelo.id === "custos_aquisicao" && dados.valor_mercadoria === null && [...COMPONENTES_SOMA, ...COMPONENTES_SUBTRAI].some((k) => dados[k] !== null)) {
        mensagens.push("Com componentes do custo, informe também o valor da mercadoria.");
      }
      if (modelo.id === "custos_aquisicao" && dados.valor_mercadoria !== null && dados.status_dado !== "pendente") {
        let soma = new Decimal(0);
        for (const k of COMPONENTES_SOMA) if (dados[k] !== null) soma = soma.plus(dados[k]!);
        for (const k of COMPONENTES_SUBTRAI) if (dados[k] !== null) soma = soma.minus(dados[k]!);
        if (soma.lte(0)) mensagens.push("A soma dos componentes do custo precisa ser maior que zero.");
        else if (dados.custo_unitario === null) dados.custo_unitario = soma.toFixed();
        else if (!new Decimal(dados.custo_unitario).eq(soma)) mensagens.push(`Custo unitário (${dados.custo_unitario}) diferente da soma dos componentes (${soma.toFixed()}).`);
      }
      if (dados.status_dado === "pendente" && dados[principal] !== null) mensagens.push("Dado pendente fica sem valor: apague o valor ou escolha outra qualidade.");
      if (dados.status_dado !== "pendente" && dados[principal] === null) mensagens.push("Valor ausente: informe o valor ou marque a qualidade como pendente (ausente nunca vira zero).");
    }
    if (dados.vigencia_inicio && dados.vigencia_fim && dados.vigencia_fim < dados.vigencia_inicio) mensagens.push("Fim da vigência antes do início.");
    if (dados.produto_codigo && !ctx.produtos.has(dados.produto_codigo)) mensagens.push(`Bateria ${dados.produto_codigo} não está cadastrada.`);
    else if (dados.produto_codigo && ctx.inativos?.produtos.has(dados.produto_codigo)) mensagens.push(`Bateria ${dados.produto_codigo} está inativa: reative o cadastro antes de importar.`);
    if (dados.fornecedor_codigo && !ctx.fornecedores.has(dados.fornecedor_codigo)) mensagens.push(`Fornecedor ${dados.fornecedor_codigo} não está cadastrado.`);
    else if (dados.fornecedor_codigo && ctx.inativos?.fornecedores.has(dados.fornecedor_codigo)) mensagens.push(`Fornecedor ${dados.fornecedor_codigo} está inativo: reative o cadastro antes de importar.`);

    const chave = chaveDe(modelo.id, dados);
    let acao: Acao = mensagens.length ? "erro" : "novo";
    if (acao === "novo") {
      const mesmos = ctx.existentes.filter((e) => e.chave === chave);
      if (modelo.id === "fornecedores" || modelo.id === "produtos") {
        if (mesmos.length) {
          acao = "existente";
          mensagens.push("Já cadastrado: não será alterado.");
        }
      } else if (modelo.id === "custos_aquisicao" || modelo.id === "custos_reposicao") {
        const igual = mesmos.find((e) => e.inicio === dados.vigencia_inicio);
        if (igual) {
          const mesmoValor = igual.valor === null ? dados.custo_unitario === null : dados.custo_unitario !== null && new Decimal(igual.valor!).eq(dados.custo_unitario);
          if (mesmoValor) {
            acao = "existente";
            mensagens.push("Já cadastrado com o mesmo valor: não será gravado de novo.");
          } else {
            acao = "erro";
            mensagens.push("Já existe custo nesta vigência com outro valor. Para corrigir, use a correção na tela de Histórico de custos.");
          }
        }
      } else {
        const principalValor = principal ? dados[principal] : null;
        const igual = mesmos.find((e) => e.inicio === dados.vigencia_inicio && (e.fim ?? null) === (dados.vigencia_fim ?? null) && (e.valor === null ? principalValor === null : principalValor !== null && new Decimal(e.valor!).eq(principalValor)));
        const conflito = mesmos.find((e) => e !== igual && sobrepoe(e.inicio!, e.fim, dados.vigencia_inicio!, dados.vigencia_fim));
        if (igual) {
          acao = "existente";
          mensagens.push("Já cadastrado com a mesma vigência e o mesmo valor: não será gravado de novo.");
        } else if (conflito) {
          acao = "erro";
          mensagens.push(`Sobrepõe a vigência já cadastrada (${brData(conflito.inicio)} a ${brData(conflito.fim)}). A importação não encerra vigências: encerre a anterior na tela e importe de novo.`);
        }
      }
    }
    resultado.push({ linha: r + 1, acao, chave, dados, mensagens });
  }

  // Duplicidades dentro do próprio arquivo.
  const validos = resultado.filter((l) => l.acao === "novo" || l.acao === "existente");
  for (let i = 0; i < validos.length; i++) {
    for (let j = i + 1; j < validos.length; j++) {
      const a = validos[i]!;
      const b = validos[j]!;
      if (a.chave !== b.chave) continue;
      const temVigencia = "vigencia_inicio" in a.dados;
      const temFim = "vigencia_fim" in a.dados;
      const repete = !temVigencia
        ? true
        : temFim
          ? sobrepoe(a.dados.vigencia_inicio!, a.dados.vigencia_fim, b.dados.vigencia_inicio!, b.dados.vigencia_fim)
          : a.dados.vigencia_inicio === b.dados.vigencia_inicio;
      if (repete) {
        for (const [x, y] of [[a, b], [b, a]] as const) {
          x.acao = "erro";
          x.mensagens.push(`Duplicada no arquivo (mesma chave${temVigencia ? " e vigência" : ""} da linha ${y.linha}).`);
        }
      }
    }
  }

  const dadosRecebidos = resultado.filter((l) => l.acao !== "exemplo");
  if (dadosRecebidos.length === 0) return { ok: false, erro: "Nenhuma linha de dados encontrada (linhas de exemplo são ignoradas)." };
  const conta = (a: Acao) => resultado.filter((l) => l.acao === a).length;
  return { ok: true, linhas: resultado, avisos, total: dadosRecebidos.length, novos: conta("novo"), existentes: conta("existente"), erros: conta("erro"), exemplos: conta("exemplo") };
}
