import type { Metadata } from "next";
import { PaginaImportacao } from "@/components/importacao/pagina-importacao";

export const metadata: Metadata = { title: "Importação" };

export default function Pagina({ searchParams }: PageProps<"/administracao/importacao">) {
  return <PaginaImportacao searchParams={searchParams} />;
}
