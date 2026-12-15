import type { Metadata } from "next";
import { PaginaDRE } from "@/components/dre/pagina-dre";

export const metadata: Metadata = { title: "DRE gerencial" };

export default function Pagina({ searchParams }: PageProps<"/inteligencia/dre">) {
  return <PaginaDRE searchParams={searchParams} />;
}
