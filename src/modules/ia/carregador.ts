/**
 * Fase 08: monta o contexto da análise no servidor, com a sessão do usuário
 * (RLS do Supabase). O navegador envia só filtros; os números vêm do motor.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { carregarDashboard, lerFiltrosPainel } from "@/modules/analise/painel";
import { lerFiltros } from "@/modules/analise/parametros-url";
import { analisarProduto } from "@/modules/analise/precificacao";
import { analisarProjecaoDRE, lerFiltrosDRE } from "@/modules/analise/resultado";
import { analisarInvestimentos, analisarRentabilidade, lerFiltrosInvestimento } from "@/modules/analise/rentabilidade";
import { type ContextoIA, contextoCatalogo, contextoDRE, contextoInvestimentos, contextoProduto, contextoRentabilidade, contextoSimulacao } from "./contexto";
import type { PedidoAnalise } from "./servico";

export async function carregarContextoIA(client: SupabaseClient, pedido: PedidoAnalise, hoje: string): Promise<ContextoIA> {
  if (pedido.tipo === "catalogo") {
    const { painel } = await carregarDashboard(client, lerFiltrosPainel(pedido.parametros, hoje));
    return contextoCatalogo(painel);
  }
  if (pedido.tipo === "dre") {
    const filtros = lerFiltrosDRE(pedido.parametros);
    if (filtros.erros.length) throw new Error(filtros.erros.join(" "));
    const { analise } = await analisarProjecaoDRE(client, filtros);
    if (!analise) throw new Error("Nenhuma projeção cadastrada");
    return contextoDRE(analise);
  }
  if (pedido.tipo === "rentabilidade") {
    const id = pedido.parametros.projecao;
    const { analise } = await analisarRentabilidade(client, id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined);
    if (!analise) throw new Error("Nenhuma projeção cadastrada");
    return contextoRentabilidade(analise);
  }
  if (pedido.tipo === "investimentos") {
    const p = pedido.parametros;
    const comparar = ["c1", "c2", "c3", "c4"].map((k) => p[k]).filter((x): x is string => !!x);
    const filtros = lerFiltrosInvestimento({ projeto: p.projeto, s_inv: p.s_inv, s_ben: p.s_ben, s_cus: p.s_cus, s_atr: p.s_atr, s_tma: p.s_tma, comparar });
    if (filtros.erros.length) throw new Error(filtros.erros.join(" "));
    return contextoInvestimentos(await analisarInvestimentos(client, filtros));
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
