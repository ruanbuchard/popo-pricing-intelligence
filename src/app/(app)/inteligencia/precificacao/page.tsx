import type { Metadata } from "next";
import { EmDesenvolvimento } from "@/components/app/pagina";

export const metadata: Metadata = { title: "Precificação" };

export default function Pagina() {
  return (
    <EmDesenvolvimento
      grupo="Inteligência financeira"
      titulo="Precificação"
      fase="Fase 06"
      descricao="Cálculo do preço de equilíbrio, preço mínimo praticável e preço-alvo de cada bateria com o motor financeiro e os parâmetros cadastrados, com memória de cálculo."
    />
  );
}
