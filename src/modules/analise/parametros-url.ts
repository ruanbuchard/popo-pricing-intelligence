/**
 * Lê os filtros das telas de Precificação e Simulador a partir da URL.
 * Tudo é validado aqui: entradas inválidas viram mensagens, nunca números inventados.
 * Percentuais e preços chegam no padrão brasileiro ("7,5" ou "1.250,00").
 */
import { Decimal, type BaseCusto } from "@/modules/pricing-engine";
import { lerNumeroBR } from "@/modules/cadastros/validacao";

export type Busca = Record<string, string | string[] | undefined>;

export interface FiltrosAnalise {
  produtoId: string | null;
  /** Texto do parâmetro produto como chegou na URL ("" quando ausente). */
  produtoInformado: string;
  data: string;
  base: BaseCusto | undefined;
  condicao: string | undefined;
  /** Desconto como fração em texto ("0.07"). */
  desconto: string;
  /** Desconto digitado, como o usuário escreveu (para devolver ao campo). */
  descontoTexto: string;
  precoNegociado: string | undefined;
  precoNegociadoTexto: string;
  devolucao: boolean;
  erros: string[];
}

const um = (b: Busca, k: string): string => {
  const v = b[k];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "7,5" → "0.075". Aceita de 0 até menos de 100. */
export function lerPercentualBR(texto: string): { ok: true; fracao: string } | { ok: false } {
  const l = lerNumeroBR(texto);
  if (!l.ok || l.valor === null) return { ok: false };
  const v = new Decimal(l.valor);
  if (v.lt(0) || v.gte(100)) return { ok: false };
  return { ok: true, fracao: v.div(100).toFixed() };
}

export function lerFiltros(b: Busca, hoje: string): FiltrosAnalise {
  const erros: string[] = [];
  const produto = um(b, "produto");
  const data = um(b, "data");
  const base = um(b, "base");
  const condicao = um(b, "condicao");
  const descontoTexto = um(b, "desconto");
  const precoTexto = um(b, "preco");

  let desconto = "0";
  if (descontoTexto !== "") {
    const p = lerPercentualBR(descontoTexto);
    if (p.ok) desconto = p.fracao;
    else erros.push("Desconto inválido: use um percentual de 0 a 99,99, com vírgula (ex.: 7,5).");
  }
  let precoNegociado: string | undefined;
  if (precoTexto !== "") {
    const l = lerNumeroBR(precoTexto);
    if (l.ok && l.valor !== null) precoNegociado = l.valor;
    else erros.push("Preço negociado inválido: use o formato 465,00.");
  }
  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(data) && !Number.isNaN(Date.parse(`${data}T00:00:00Z`));
  if (data !== "" && !dataOk) erros.push("Data de referência inválida: usamos a data de hoje.");

  return {
    produtoId: UUID.test(produto) ? produto.toLowerCase() : null,
    produtoInformado: produto,
    data: dataOk ? data : hoje,
    base: base === "aquisicao" || base === "reposicao" ? base : undefined,
    condicao: /^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(condicao) ? condicao : undefined,
    desconto,
    descontoTexto,
    precoNegociado,
    precoNegociadoTexto: precoTexto,
    devolucao: um(b, "devolucao") !== "nao",
    erros,
  };
}
