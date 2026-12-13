import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Baterias" };

export default function Pagina({ searchParams }: PageProps<"/cadastros/baterias">) {
  return (
    <PaginaCadastros
      titulo="Baterias"
      grupo="Cadastros"
      descricao="Modelos de baterias, fornecedor principal, categoria de devolução e preço de tabela com vigência."
      caminho="/cadastros/baterias"
      chaves={["produtos", "precos_tabela"]}
      searchParams={searchParams}
    />
  );
}
