import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Metas de rentabilidade" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/metas-rentabilidade">) {
  return (
    <PaginaCadastros
      titulo="Metas de rentabilidade"
      grupo="Configurações financeiras"
      descricao="Margem operacional desejada, base de custo da precificação e modalidade de recebimento de referência. Só uma meta vale por vez."
      caminho="/configuracoes/metas-rentabilidade"
      chaves={["politicas_preco"]}
      searchParams={searchParams}
    />
  );
}
