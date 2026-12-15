import { redirect } from "next/navigation";

/** Endereço antigo: as taxas de recebimento agora ficam em Despesas variáveis (seção financeira). */
export default function Pagina() {
  redirect("/configuracoes/despesas-variaveis#condicoes_pagamento");
}
