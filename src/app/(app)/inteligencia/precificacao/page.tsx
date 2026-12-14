import type { Metadata } from "next";
import { PaginaPrecificacao } from "@/components/analise/pagina-precificacao";

export const metadata: Metadata = { title: "Precificação" };

export default function Pagina({ searchParams }: PageProps<"/inteligencia/precificacao">) {
  return <PaginaPrecificacao searchParams={searchParams} />;
}
