import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Baterias usadas" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/baterias-usadas">) {
  return (
    <PaginaCadastros
      titulo="Baterias usadas"
      grupo="Configurações financeiras"
      descricao="Categorias por tamanho e regras do adicional sem devolução. O desconto comercial incide só sobre a bateria nova."
      caminho="/configuracoes/baterias-usadas"
      chaves={["categorias_devolucao", "regras_bateria_usada"]}
      searchParams={searchParams}
    />
  );
}
