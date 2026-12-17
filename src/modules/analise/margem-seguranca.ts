/**
 * QA-03 (validação independente rc.4): texto da margem de segurança conforme o
 * sinal. A fórmula não muda (margem = faturamento projetado − ponto de
 * equilíbrio); só a leitura. Com margem negativa, "quanto pode cair antes do
 * prejuízo" não faz sentido: a projeção já está abaixo do equilíbrio.
 */
import { Decimal, formatarMoeda } from "@/modules/pricing-engine";

export interface LeituraMargemSeguranca {
  /** Frase curta com a distância em reais, ou null se o indicador não existe. */
  destaque: string | null;
  /** Explicação do indicador, coerente com o sinal. */
  ajuda: string;
  situacao: "folga" | "equilibrio" | "abaixo" | "indisponivel";
}

export function leituraMargemSeguranca(valor: Decimal | string | null, motivo: string | null): LeituraMargemSeguranca {
  const margem = valor === null ? null : new Decimal(valor);
  if (margem === null) return { destaque: null, ajuda: motivo ?? "Sem dados suficientes para calcular a margem de segurança.", situacao: "indisponivel" };
  if (margem.isNegative() && !margem.isZero()) {
    return {
      destaque: `Abaixo do equilíbrio em ${formatarMoeda(margem.abs())}`,
      ajuda: `A projeção já está abaixo do ponto de equilíbrio: faltam ${formatarMoeda(margem.abs())} de faturamento, mantida a composição de vendas, para o resultado operacional chegar a zero. Não é garantia.`,
      situacao: "abaixo",
    };
  }
  if (margem.isZero()) {
    return { destaque: "Exatamente no equilíbrio", ajuda: "O faturamento projetado é igual ao ponto de equilíbrio: qualquer queda gera prejuízo operacional. Não é garantia.", situacao: "equilibrio" };
  }
  return {
    destaque: `Folga sobre o equilíbrio: ${formatarMoeda(margem)}`,
    ajuda: "Quanto o faturamento projetado pode cair antes do prejuízo operacional. Não é garantia.",
    situacao: "folga",
  };
}
