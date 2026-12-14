import { type Decimal, lerDecimal, precoComercialMinimo } from "./decimal";
import { type EntradasPreco, type ResultadoPrecos, calcularPrecos } from "./precos";
import type { Dado, Qualidade } from "./qualidade";

/**
 * Precificação por modalidade de recebimento (motor 1.5.0).
 *
 * Responde: qual preço praticar em cada modalidade para atingir a MESMA meta?
 * Custo (C), tributos (T), despesas variáveis (V), rateio (F) e meta (L) são
 * idênticos em todas as linhas; só a taxa de recebimento (G) muda. A taxa é
 * despesa financeira sobre a VENDA: nunca entra no custo de aquisição.
 *
 * Reaproveita calcularPrecos: nenhuma fórmula nova de preço.
 */

export interface ModalidadeParaPrecificar {
  codigo: string;
  nome: string;
  /** G: taxa efetiva da modalidade, % do preço (já inclui antecipação, se houver). */
  taxa: Dado;
}

export interface LinhaPrecificacaoModalidade {
  codigo: string;
  nome: string;
  ehReferencia: boolean;
  /** Custo usado na linha: o mesmo em todas (prova de invariância). */
  custo: Decimal | null;
  taxa: Decimal | null;
  /** Pec arredondado para cima ao centavo. Não é preço sustentável. */
  limiteCoberturaVariavel: Decimal | null;
  /** Peo arredondado para cima ao centavo. */
  equilibrioOperacional: Decimal | null;
  /** Preço-alvo comercial (para cima ao centavo). */
  precoAlvo: Decimal | null;
  /** Palvo da linha − Palvo da referência, em reais. */
  diferencaReferencia: Decimal | null;
  /** (Palvo da linha − Palvo da referência) / Palvo da referência. */
  diferencaReferenciaPercentual: Decimal | null;
  qualidade: { contribuicao: Qualidade; operacional: Qualidade; alvo: Qualidade };
  precos: ResultadoPrecos;
}

export function precificarPorModalidade(
  base: Omit<EntradasPreco, "condicaoPagamento">,
  modalidades: readonly ModalidadeParaPrecificar[],
  codigoReferencia: string | null,
): LinhaPrecificacaoModalidade[] {
  const linhas: LinhaPrecificacaoModalidade[] = modalidades.map((m) => {
    const precos = calcularPrecos({ ...base, condicaoPagamento: m.taxa });
    const Peo = precos.precoEquilibrioOperacional;
    return {
      codigo: m.codigo,
      nome: m.nome,
      ehReferencia: m.codigo === codigoReferencia,
      custo: lerOuNulo(base.custo),
      taxa: lerOuNulo(m.taxa),
      limiteCoberturaVariavel: precos.precoMinimoPraticavel,
      equilibrioOperacional: Peo === null ? null : precoComercialMinimo(Peo),
      precoAlvo: precos.precoAlvoComercial,
      diferencaReferencia: null,
      diferencaReferenciaPercentual: null,
      qualidade: precos.indicadores,
      precos,
    };
  });
  const ref = linhas.find((l) => l.ehReferencia)?.precoAlvo ?? null;
  for (const l of linhas) {
    if (ref === null || l.precoAlvo === null) continue;
    l.diferencaReferencia = l.precoAlvo.minus(ref);
    if (!ref.isZero()) l.diferencaReferenciaPercentual = l.diferencaReferencia.div(ref);
  }
  return linhas;
}

function lerOuNulo(d: Dado | undefined): Decimal | null {
  if (!d || d.valor === null) return null;
  const l = lerDecimal(d.valor);
  return l.ok ? l.valor : null;
}
