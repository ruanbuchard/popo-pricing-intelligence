/**
 * Motor financeiro do Popô Pricing Intelligence.
 * Código puro: sem banco, rede ou tela (ADR 0002). Única fonte oficial de números.
 * Fronteira: valores entram como texto decimal; dentro, tudo é Decimal (AUD-04).
 */
export { Decimal, dec, lerDecimal, precoComercialMinimo, valorCobrado } from "./decimal";
export type { Leitura, ValorDecimal } from "./decimal";
export * from "./erros";
export * from "./qualidade";
export * from "./vigencia";
export * from "./rateio";
export * from "./precos";
export * from "./desconto";
export * from "./equilibrio";
export * from "./bateriaUsada";
export * from "./formatacao";
export * from "./analise";
export * from "./comercial";
export * from "./modalidades";
export * from "./painel";
export * from "./custoEfetivo";
export * from "./resultado";
export * from "./rentabilidade";
export * from "./investimentos";
