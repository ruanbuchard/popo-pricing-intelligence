/**
 * Fase 08: monta o contexto da análise no servidor, com a sessão do usuário
 * (RLS do Supabase). O navegador envia só filtros; os números vêm do motor.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { carregarDashboard, lerFiltrosPainel } from "@/modules/analise/painel";
import { lerFiltros } from "@/modules/analise/parametros-url";
import { analisarProduto } from "@/modules/analise/precificacao";
import { type ContextoIA, contextoCatalogo, contextoProduto, contextoSimulacao } from "./contexto";
import type { PedidoAnalise } from "./servico";

export async function carregarContextoIA(client: SupabaseClient, pedido: PedidoAnalise, hoje: string): Promise<ContextoIA> {
  if (pedido.tipo === "catalogo") {
    const { painel } = await carregarDashboard(client, lerFiltrosPainel(pedido.parametros, hoje));
    return contextoCatalogo(painel);
  }
  const f = lerFiltros(pedido.parametros, hoje);
  if (!f.produtoId) throw new Error("Produto não informado");
  const analise = await analisarProduto(client, {
    produtoId: f.produtoId,
    data: f.data,
    base: f.base,
    condicao: f.condicao,
    desconto: pedido.tipo === "simulacao" ? f.desconto : "0",
    precoNegociado: pedido.tipo === "simulacao" ? f.precoNegociado : undefined,
  });
  return pedido.tipo === "produto" ? contextoProduto(analise) : contextoSimulacao(analise);
}
