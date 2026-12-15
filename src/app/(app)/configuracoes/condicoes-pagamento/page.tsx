import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Taxas de recebimento" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/condicoes-pagamento">) {
  return (
    <PaginaCadastros
      titulo="Taxas de recebimento"
      grupo="Configurações financeiras"
      descricao="Despesas financeiras sobre as vendas: taxa efetiva, parcelas e prazo de recebimento de cada modalidade (PIX, débito, crédito). Não fazem parte do custo de aquisição: as compras de fornecedores são pagas por boleto, sem encargo presumido."
      caminho="/configuracoes/condicoes-pagamento"
      chaves={["condicoes_pagamento"]}
      searchParams={searchParams}
    />
  );
}
