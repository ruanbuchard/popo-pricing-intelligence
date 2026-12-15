import type { Metadata } from "next";
import { PaginaInvestimentos } from "@/components/rentabilidade/pagina-investimentos";

export const metadata: Metadata = { title: "ROI e investimentos" };

export default function Pagina({ searchParams }: PageProps<"/inteligencia/investimentos">) {
  return <PaginaInvestimentos searchParams={searchParams} />;
}
