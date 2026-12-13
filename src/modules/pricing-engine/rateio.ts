import type { ErroCalculo } from "./erros";
import { type Dado, dadoPendente, lerDado, piorStatus } from "./qualidade";

export interface ResultadoRateio {
  /** F como Dado; pendente quando não dá para calcular. */
  percentual: Dado;
  erros: ErroCalculo[];
}

/**
 * Percentual de despesas fixas rateadas (RN-R01):
 * F = despesas fixas de Baterias ÷ faturamento previsto de Baterias.
 * Faturamento zero, vazio ou negativo impede o rateio (RN-R04).
 * Despesa negativa ou valor inválido é erro, não dado ausente (AUD-04).
 * REV-01: o resultado nunca é "confirmada", porque depende de uma previsão.
 */
export function calcularPercentualFixo(despesasFixas: Dado, faturamentoPrevisto: Dado): ResultadoRateio {
  const df = lerDado(despesasFixas);
  const fat = lerDado(faturamentoPrevisto);
  const erros: ErroCalculo[] = [];
  if (df.tipo === "invalido") erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Despesas fixas: ${df.motivo}.` });
  if (fat.tipo === "invalido") erros.push({ codigo: "VALOR_INVALIDO", mensagem: `Faturamento previsto: ${fat.motivo}.` });
  if (df.tipo === "valor" && df.valor.lt(0)) {
    erros.push({ codigo: "DESPESA_NEGATIVA", mensagem: "Despesas fixas não podem ser negativas." });
  }
  if (erros.length > 0) return { percentual: dadoPendente("Dados do rateio inválidos"), erros };
  if (df.tipo !== "valor") return { percentual: dadoPendente("Despesas fixas de Baterias não informadas"), erros };
  if (fat.tipo !== "valor") return { percentual: dadoPendente("Faturamento previsto não informado"), erros };
  if (fat.valor.lte(0)) {
    return { percentual: dadoPendente("Faturamento previsto zero ou negativo impede o rateio"), erros };
  }
  const F = df.valor.div(fat.valor);
  if (F.gte(1)) {
    erros.push({
      codigo: "SOMA_EXCEDE_100",
      mensagem: "Despesas fixas iguais ou maiores que o faturamento previsto: o rateio passa de 100%.",
    });
    return { percentual: dadoPendente("Rateio acima de 100%"), erros };
  }
  // REV-01: o faturamento é uma previsão. O rateio é sempre, no máximo,
  // "estimada", mesmo com despesas e previsão confirmadas. Fictícia e
  // pendente continuam como estão (são piores que estimada).
  return {
    percentual: {
      valor: F.toString(),
      status: piorStatus([despesasFixas.status, faturamentoPrevisto.status, "estimada"]),
      motivo: "Rateio pelo faturamento previsto: é uma estimativa.",
    },
    erros,
  };
}
