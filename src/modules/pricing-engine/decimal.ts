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

/**
 * AUD-04: nas fronteiras do sistema (telas, banco, API) valores financeiros
 * chegam como texto decimal ("166.67"), nunca como `number`. Dentro do motor,
 * tudo é Decimal.
 */
export type ValorDecimal = string | Decimal;

export const UM = new Decimal(1);

/** Texto decimal aceito: sinal opcional, dígitos, ponto e casas. Sem expoente, vírgula ou espaços. */
const TEXTO_DECIMAL = /^-?(0|[1-9]\d*)(\.\d+)?$/;

export type Leitura = { ok: true; valor: Decimal } | { ok: false; motivo: string };

/** Lê um valor da fronteira com validação estrita. Recusa NaN, Infinity, vazio e `number`. */
export function lerDecimal(valor: unknown): Leitura {
  if (valor instanceof Decimal) {
    return valor.isFinite() ? { ok: true, valor } : { ok: false, motivo: "valor não finito" };
  }
  if (typeof valor !== "string") {
    return { ok: false, motivo: "valor precisa ser texto decimal, como \"10.50\"" };
  }
  if (!TEXTO_DECIMAL.test(valor)) {
    return { ok: false, motivo: `"${valor}" não é um número decimal válido` };
  }
  return { ok: true, valor: new Decimal(valor) };
}

/** Converte ou lança erro. Para uso interno e em testes; nas fronteiras prefira `lerDecimal`. */
export function dec(valor: ValorDecimal): Decimal {
  const r = lerDecimal(valor);
  if (!r.ok) throw new RangeError(r.motivo);
  return r.valor;
}

/**
 * AUD-04: preço comercial. Arredonda PARA CIMA até o centavo, para que o
 * preço praticado nunca fique abaixo do valor calculado (por exemplo, o preço
 * mínimo). Diferente do arredondamento de exibição, que é meio para cima.
 */
export function precoComercialMinimo(valor: Decimal): Decimal {
  return valor.toDecimalPlaces(2, Decimal.ROUND_CEIL);
}

/** Valor efetivamente cobrado em reais: arredondado ao centavo, meio para cima. */
export function valorCobrado(valor: Decimal): Decimal {
  return valor.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}
