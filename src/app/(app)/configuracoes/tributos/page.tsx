import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Tributos" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/tributos">) {
  return (
    <PaginaCadastros
      titulo="Tributos"
      grupo="Configurações financeiras"
      descricao="Alíquotas parametrizáveis sobre a venda. Valores fictícios: o regime tributário real não é presumido."
      caminho="/configuracoes/tributos"
      chaves={["tributos_venda"]}
      searchParams={searchParams}
    />
  );
}
