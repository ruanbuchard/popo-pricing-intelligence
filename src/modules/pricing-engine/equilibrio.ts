import { type Decimal, type ValorDecimal, dec } from "./decimal";
import type { ErroCalculo } from "./precos";

export interface ItemVendido {
  receita: ValorDecimal;
  margemContribuicao: ValorDecimal;
}

/** MC% média ponderada pela receita: Σ MC ÷ Σ receita. */
export function margemMediaPonderada(itens: readonly ItemVendido[]): Decimal | null {
  const receita = itens.reduce((s, i) => s.plus(dec(i.receita)), dec(0));
  if (receita.lte(0)) return null;
  const mc = itens.reduce((s, i) => s.plus(dec(i.margemContribuicao)), dec(0));
  return mc.div(receita);
}

export interface ResultadoEquilibrio {
  erros: ErroCalculo[];
  /** Faturamento em que o resultado operacional é zero. */
  faturamentoEquilibrio: Decimal | null;
}

/** Ponto de equilíbrio de Baterias: PE = DF ÷ MC% média ponderada. */
export function pontoEquilibrio(despesasFixas: ValorDecimal, mcPercentualMedia: ValorDecimal): ResultadoEquilibrio {
  const DF = dec(despesasFixas);
  const mc = dec(mcPercentualMedia);
  if (mc.lte(0)) {
    return {
      erros: [
        {
          codigo: "MARGEM_MEDIA_NAO_POSITIVA",
          mensagem:
            "A margem de contribuição média é zero ou negativa: nenhum faturamento cobre as despesas fixas.",
        },
      ],
      faturamentoEquilibrio: null,
    };
  }
  return { erros: [], faturamentoEquilibrio: DF.div(mc) };
}
