import type { Metadata } from "next";
import { PaginaSimulador } from "@/components/analise/pagina-simulador";

export const metadata: Metadata = { title: "Simulador financeiro" };

export default function Pagina({ searchParams }: PageProps<"/inteligencia/simulador">) {
  return <PaginaSimulador searchParams={searchParams} />;
}
