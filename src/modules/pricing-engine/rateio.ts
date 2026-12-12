import { dec } from "./decimal";
import { type Dado, dadoPendente, piorStatus, valorDe } from "./qualidade";

/**
 * Percentual de despesas fixas rateadas (RN-R01):
 * F = despesas fixas de Baterias ÷ faturamento previsto de Baterias.
 * Faturamento zero, vazio ou negativo impede o rateio (RN-R04).
 */
export function calcularPercentualFixo(despesasFixas: Dado, faturamentoPrevisto: Dado): Dado {
  const df = valorDe(despesasFixas);
  const fat = valorDe(faturamentoPrevisto);
  if (df === null) return dadoPendente("Despesas fixas de Baterias não informadas");
  if (fat === null) return dadoPendente("Faturamento previsto não informado");
  if (fat.lte(0)) return dadoPendente("Faturamento previsto zero ou negativo impede o rateio");
  if (df.lt(0)) return dadoPendente("Despesas fixas negativas são inválidas");
  return {
    valor: dec(df).div(fat),
    status: piorStatus([despesasFixas.status, faturamentoPrevisto.status]),
  };
}
