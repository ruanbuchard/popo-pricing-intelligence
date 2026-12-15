import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";
import { CartaoRateio } from "@/components/cadastros/cartao-rateio";
export const metadata: Metadata = { title: "Despesas fixas e faturamento previsto" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/despesas-fixas">) {
  return (
    <PaginaCadastros
      titulo="Despesas fixas e faturamento previsto"
      grupo="Configurações financeiras"
      descricao="Despesas fixas mensais atribuídas às baterias e o faturamento previsto que serve de base para o rateio."
      caminho="/configuracoes/despesas-fixas"
      chaves={["despesas_fixas", "faturamento_previsto"]}
      searchParams={searchParams}
      extra={<CartaoRateio />}
    />
  );
}
