import { type Decimal, UM, lerDecimal, precoComercialMinimo, valorCobrado } from "./decimal";
import { type Dado, lerDado } from "./qualidade";

/**
 * Fase 06, seção 10: visão comercial do Vendedor.
 * Usa SÓ dados comerciais (preço de tabela, limite de desconto e adicional).
 * Nenhum custo, margem ou despesa entra aqui, então nada disso pode vazar
 * para o navegador do Vendedor.
 */

export type SituacaoComercial = "dentro_politica" | "autorizacao_gestor" | "dados_insuficientes";

export const SITUACOES_COMERCIAIS: Record<SituacaoComercial, { titulo: string; explicacao: string }> = {
  dentro_politica: {
    titulo: "Dentro da política demonstrativa",
    explicacao: "O desconto respeita o limite configurado para o Vendedor. Dados fictícios: não é autorização de venda real.",
  },
  autorizacao_gestor: {
    titulo: "Necessária autorização do gestor",
    explicacao: "O preço fica abaixo do mínimo que o Vendedor pode praticar sozinho.",
  },
  dados_insuficientes: {
    titulo: "Dados insuficientes",
    explicacao: "Falta informação comercial para decidir. Consulte o gestor.",
  },
};

export interface EntradasVendaVendedor {
  precoTabela: Dado;
  /** Desconto pretendido como fração em texto ("0.05" = 5%). */
  desconto: string;
  /** Limite absoluto de desconto do Vendedor; null = não configurado. */
  limiteVendedor: string | null;
  /** Há política de preços vigente na data? */
  politicaVigente: boolean;
  produtoAtivo: boolean;
  /** O cliente devolve a bateria usada? */
  devolve: boolean;
  adicionalSemDevolucao: Dado;
}

export interface ResultadoVendaVendedor {
  precoTabela: Decimal | null;
  /** Preço da bateria nova com desconto, em centavos (meio para cima). */
  precoCobrado: Decimal | null;
  descontoReais: Decimal | null;
  descontoEfetivo: Decimal | null;
  /** Menor preço que o Vendedor pode praticar sozinho: Ptab × (1 − limite), arredondado PARA CIMA. */
  precoMinimoAutorizado: Decimal | null;
  /** Adicional sem devolução (sem desconto, regra H-02). null quando há devolução. */
  adicional: Decimal | null;
  /** Total cobrado do cliente: bateria nova + adicional. */
  totalCobrado: Decimal | null;
  situacao: SituacaoComercial;
  motivos: string[];
}

export function simularVendaVendedor(e: EntradasVendaVendedor): ResultadoVendaVendedor {
  const motivos: string[] = [];
  const r: ResultadoVendaVendedor = {
    precoTabela: null,
    precoCobrado: null,
    descontoReais: null,
    descontoEfetivo: null,
    precoMinimoAutorizado: null,
    adicional: null,
    totalCobrado: null,
    situacao: "dados_insuficientes",
    motivos,
  };

  const ptab = lerDado(e.precoTabela);
  const ld = lerDecimal(e.desconto);
  if (!ld.ok || ld.valor.lt(0) || ld.valor.gte(1)) {
    motivos.push("O desconto precisa ser de 0% até menos de 100%.");
    return r;
  }
  const d = ld.valor;
  if (ptab.tipo !== "valor" || ptab.valor.lte(0)) {
    motivos.push("Preço de tabela sem valor vigente.");
    return r;
  }
  const Ptab = ptab.valor;
  const cobrado = valorCobrado(Ptab.times(UM.minus(d)));
  if (cobrado.lte(0)) {
    motivos.push("Com esse desconto, o preço fica em R$ 0,00.");
    return r;
  }
  r.precoTabela = Ptab;
  r.precoCobrado = cobrado;
  r.descontoReais = Ptab.minus(cobrado);
  r.descontoEfetivo = UM.minus(cobrado.div(Ptab));

  let adicionalOk = true;
  if (e.devolve) {
    r.totalCobrado = cobrado;
  } else {
    const a = lerDado(e.adicionalSemDevolucao);
    if (a.tipo === "valor" && a.valor.gte(0)) {
      r.adicional = a.valor;
      r.totalCobrado = cobrado.plus(a.valor);
    } else {
      adicionalOk = false;
      motivos.push("Adicional sem devolução não cadastrado para esta bateria.");
    }
  }

  let limite: Decimal | null = null;
  if (e.limiteVendedor !== null) {
    const ll = lerDecimal(e.limiteVendedor);
    if (ll.ok && ll.valor.gte(0) && ll.valor.lt(1)) limite = ll.valor;
  }
  if (!e.produtoAtivo) motivos.push("Produto inativo.");
  if (!e.politicaVigente) motivos.push("Sem política de preços vigente.");
  if (limite === null) motivos.push("Limite de desconto do Vendedor não configurado.");
  if (motivos.length > 0 || !adicionalOk || limite === null) {
    r.situacao = "dados_insuficientes";
    return r;
  }

  // Limite absoluto: o mínimo é arredondado para cima (10,06 com 10% → 9,06).
  r.precoMinimoAutorizado = precoComercialMinimo(Ptab.times(UM.minus(limite)));
  if (cobrado.lt(r.precoMinimoAutorizado)) {
    r.situacao = "autorizacao_gestor";
    motivos.push("Desconto acima do limite do Vendedor.");
  } else {
    r.situacao = "dentro_politica";
  }
  return r;
}
