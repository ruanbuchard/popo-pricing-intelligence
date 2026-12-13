import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Fornecedores" };

export default function Pagina({ searchParams }: PageProps<"/cadastros/fornecedores">) {
  return (
    <PaginaCadastros
      titulo="Fornecedores"
      grupo="Cadastros"
      descricao="Distribuidores fictícios. Inativar mantém o fornecedor no histórico de custos."
      caminho="/cadastros/fornecedores"
      chaves={["fornecedores"]}
      searchParams={searchParams}
    />
  );
}
