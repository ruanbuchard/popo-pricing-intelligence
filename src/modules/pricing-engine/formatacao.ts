import { Decimal, type ValorDecimal, dec } from "./decimal";

/** Arredonda meio para cima (ROUND_HALF_UP). Use só na EXIBIÇÃO; preços praticados usam `precoComercialMinimo`. */
export function arredondar(valor: ValorDecimal, casas: number): string {
  return dec(valor).toFixed(casas, Decimal.ROUND_HALF_UP);
}

function comSeparadores(fixo: string): string {
  const negativo = fixo.startsWith("-");
  const [inteiro, fracao] = (negativo ? fixo.slice(1) : fixo).split(".");
  const milhar = inteiro!.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "-" : ""}${milhar}${fracao ? `,${fracao}` : ""}`;
}

/** R$ com 2 casas, padrão brasileiro. Ex.: "120000" → "R$ 120.000,00". */
export function formatarMoeda(valor: ValorDecimal): string {
  return `R$ ${comSeparadores(arredondar(valor, 2))}`;
}

/** Fração para percentual com 2 casas. Ex.: "0.25" → "25,00%". */
export function formatarPercentual(fracao: ValorDecimal): string {
  return `${comSeparadores(arredondar(dec(fracao).times(100), 2))}%`;
}

/** Multiplicador com 2 casas e "×". Ex.: "2.5" → "2,50×". */
export function formatarMultiplicador(valor: ValorDecimal, casas = 2): string {
  return `${comSeparadores(arredondar(valor, casas))}×`;
}

/** Markup com 4 casas. Ex.: 1,666666... → "1,6667". */
export function formatarMarkup(valor: ValorDecimal): string {
  return comSeparadores(arredondar(valor, 4));
}
