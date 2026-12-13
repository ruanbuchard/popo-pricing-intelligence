import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Despesas variáveis" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/despesas-variaveis">) {
  return (
    <PaginaCadastros
      titulo="Despesas variáveis"
      grupo="Configurações financeiras"
      descricao="Despesas percentuais sobre o preço de venda, como comissão e garantia."
      caminho="/configuracoes/despesas-variaveis"
      chaves={["despesas_variaveis"]}
      searchParams={searchParams}
    />
  );
}
