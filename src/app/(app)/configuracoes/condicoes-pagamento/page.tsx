import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Condições de pagamento" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/condicoes-pagamento">) {
  return (
    <PaginaCadastros
      titulo="Condições de pagamento"
      grupo="Configurações financeiras"
      descricao="Taxa efetiva e prazo de recebimento de cada forma de pagamento."
      caminho="/configuracoes/condicoes-pagamento"
      chaves={["condicoes_pagamento"]}
      searchParams={searchParams}
    />
  );
}
