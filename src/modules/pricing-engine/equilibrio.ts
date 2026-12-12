import { type Decimal, lerDecimal } from "./decimal";
import type { ErroCalculo } from "./erros";

export interface ItemVendido {
  receita: string;
  margemContribuicao: string;
}

/** MC% média ponderada pela receita: Σ MC ÷ Σ receita. null se a receita total não for positiva. */
export function margemMediaPonderada(itens: readonly ItemVendido[]): Decimal | null {
  let receita: Decimal | null = null;
  let mc: Decimal | null = null;
  for (const i of itens) {
    const r = lerDecimal(i.receita);
    const m = lerDecimal(i.margemContribuicao);
    if (!r.ok || !m.ok || r.valor.lt(0)) return null;
    receita = receita === null ? r.valor : receita.plus(r.valor);
    mc = mc === null ? m.valor : mc.plus(m.valor);
  }
  if (receita === null || mc === null || receita.lte(0)) return null;
  return mc.div(receita);
}

export interface ResultadoEquilibrio {
  erros: ErroCalculo[];
  /** Faturamento em que o resultado operacional é zero. */
  faturamentoEquilibrio: Decimal | null;
}

/** Ponto de equilíbrio de Baterias: PE = DF ÷ MC% média ponderada. */
export function pontoEquilibrio(despesasFixas: string, mcPercentualMedia: string): ResultadoEquilibrio {
  const DF = lerDecimal(despesasFixas);
  const mc = lerDecimal(mcPercentualMedia);
  const erros: ErroCalculo[] = [];
  if (!DF.ok) erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Despesas fixas: ${DF.motivo}.` });
  if (!mc.ok) erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Margem média: ${mc.motivo}.` });
  if (!DF.ok || !mc.ok) return { erros, faturamentoEquilibrio: null };
  if (DF.valor.lt(0)) {
    return {
      erros: [{ codigo: "DESPESA_NEGATIVA", mensagem: "Despesas fixas não podem ser negativas." }],
      faturamentoEquilibrio: null,
    };
  }
  if (mc.valor.lte(0) || mc.valor.gt(1)) {
    return {
      erros: [
        {
          codigo: "MARGEM_MEDIA_NAO_POSITIVA",
          mensagem: "A margem de contribuição média precisa estar entre 0% e 100%: com margem zero ou negativa, nenhum faturamento cobre as despesas fixas.",
        },
      ],
      faturamentoEquilibrio: null,
    };
  }
  return { erros: [], faturamentoEquilibrio: DF.valor.div(mc.valor) };
}
