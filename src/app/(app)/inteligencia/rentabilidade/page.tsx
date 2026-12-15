import type { Metadata } from "next";
import { PaginaRentabilidade } from "@/components/rentabilidade/pagina-rentabilidade";

export const metadata: Metadata = { title: "Rentabilidade" };

export default function Pagina({ searchParams }: PageProps<"/inteligencia/rentabilidade">) {
  return <PaginaRentabilidade searchParams={searchParams} />;
}
