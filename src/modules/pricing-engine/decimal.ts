import DecimalBase from "decimal.js";

/**
 * Decimal configurado para o motor financeiro: 34 dígitos significativos e
 * arredondamento meio para cima. Nunca use `number` para dinheiro ou percentual.
 */
export const Decimal = DecimalBase.clone({
  precision: 34,
  rounding: DecimalBase.ROUND_HALF_UP,
});
export type Decimal = InstanceType<typeof Decimal>;
export type ValorDecimal = string | number | Decimal;

export const ZERO = new Decimal(0);
export const UM = new Decimal(1);

export function dec(valor: ValorDecimal): Decimal {
  return new Decimal(valor);
}
