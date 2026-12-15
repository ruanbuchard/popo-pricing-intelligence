import type { Metadata } from "next";
import { EmDesenvolvimento } from "@/components/app/pagina";

export const metadata: Metadata = { title: "Analista IA" };

export default function Pagina() {
  return (
    <EmDesenvolvimento
      grupo="Inteligência financeira"
      titulo="Analista IA"
      fase="Fase 08"
      descricao="Assistente que explica os resultados do motor em linguagem simples. A IA não calcula preços nem altera cadastros, e o sistema funciona sem ela."
    />
  );
}
