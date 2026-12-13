import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Política de preços" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/politica-precos">) {
  return (
    <PaginaCadastros
      titulo="Política de preços"
      grupo="Configurações financeiras"
      descricao="Margem operacional desejada, limite de desconto do Vendedor e base de custo usada na precificação."
      caminho="/configuracoes/politica-precos"
      chaves={["politicas_preco"]}
      searchParams={searchParams}
    />
  );
}
