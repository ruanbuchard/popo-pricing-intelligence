import { redirect } from "next/navigation";

/** Endereço antigo: a tela passou a se chamar "Metas de rentabilidade" (realinhamento do produto). */
export default function Pagina() {
  redirect("/configuracoes/metas-rentabilidade");
}
