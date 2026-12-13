import type { Metadata } from "next";
import { EmDesenvolvimento } from "@/components/app/pagina";

export const metadata: Metadata = { title: "Simulador comercial" };

export default function Pagina() {
  return (
    <EmDesenvolvimento
      grupo="Inteligência financeira"
      titulo="Simulador comercial"
      fase="Fase 06"
      descricao="Simulação de descontos, condições de pagamento e devolução da bateria usada no balcão, com os limites de aprovação do Vendedor."
    />
  );
}
