import type { Metadata } from "next";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";
import { EvolucaoCustos } from "@/components/custos/evolucao-custos";

export const metadata: Metadata = { title: "Histórico de custos" };

export default function Pagina({ searchParams }: PageProps<"/cadastros/custos">) {
  return (
    <>
      <PaginaCadastros
        titulo="Histórico de custos"
        grupo="Cadastros"
        descricao="Custos de aquisição e de reposição ficam separados e nunca são sobrescritos. Correções viram registros novos, com auditoria."
        caminho="/cadastros/custos"
        chaves={["custos_aquisicao", "custos_reposicao"]}
        searchParams={searchParams}
      />
      <EvolucaoCustos searchParams={searchParams} />
    </>
  );
}
