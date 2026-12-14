/**
 * Fase 06, seção 10: visão comercial do Vendedor.
 * Lê SÓ a projeção comercial do banco (funções comercial_*), que não devolve
 * custo, margem, despesa, taxa nem benefício da bateria usada. Assim nada disso
 * pode chegar ao navegador do Vendedor, nem escondido.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITUACOES_COMERCIAIS, type SituacaoComercial, simularVendaVendedor } from "@/modules/pricing-engine";
import { paraDadoSeguro } from "@/modules/dados/numerico";

export interface ProdutoComercial {
  id: string;
  codigo: string;
  marca: string;
  modelo: string;
  descricao: string | null;
  categoria: string;
  capacidadeAh: string;
  precoTabela: string | null;
  statusPreco: string;
  adicional: string | null;
  statusAdicional: string | null;
}

export interface CondicaoComercial {
  codigo: string;
  nome: string;
  modalidade: string;
  parcelas: number;
}

export interface VisaoComercial {
  produtos: ProdutoComercial[];
  condicoes: CondicaoComercial[];
  limiteVendedor: string | null;
  politicaVigente: boolean;
}

export async function carregarVisaoComercial(client: SupabaseClient, data: string): Promise<VisaoComercial> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Data de referência inválida");
  const [prod, cond, pol] = await Promise.all([
    client.rpc("comercial_produtos", { p_data: data }),
    client.rpc("comercial_condicoes", { p_data: data }),
    client.rpc("comercial_politica", { p_data: data }),
  ]);
  for (const r of [prod, cond, pol]) if (r.error) throw new Error(`Falha ao ler a visão comercial: ${r.error.message}`);
  const politica = ((pol.data ?? []) as Record<string, unknown>[])[0];
  return {
    produtos: ((prod.data ?? []) as Record<string, unknown>[]).map((l) => ({
      id: String(l.id),
      codigo: String(l.codigo),
      marca: String(l.marca),
      modelo: String(l.modelo),
      descricao: (l.descricao as string | null) ?? null,
      categoria: String(l.categoria),
      capacidadeAh: String(l.capacidade_ah),
      precoTabela: (l.preco_tabela as string | null) ?? null,
      statusPreco: String(l.status_preco ?? "pendente"),
      adicional: (l.adicional_sem_devolucao as string | null) ?? null,
      statusAdicional: (l.status_adicional as string | null) ?? null,
    })),
    condicoes: ((cond.data ?? []) as Record<string, unknown>[]).map((l) => ({
      codigo: String(l.codigo),
      nome: String(l.nome),
      modalidade: String(l.modalidade),
      parcelas: Number(l.parcelas),
    })),
    limiteVendedor: politica && typeof politica.desconto_maximo_vendedor === "string" ? politica.desconto_maximo_vendedor : null,
    politicaVigente: politica !== undefined,
  };
}

export interface SimulacaoComercial {
  precoTabela: string | null;
  precoCobrado: string | null;
  descontoReais: string | null;
  descontoEfetivo: string | null;
  precoMinimoAutorizado: string | null;
  adicional: string | null;
  totalCobrado: string | null;
  situacao: SituacaoComercial;
  situacaoTitulo: string;
  situacaoExplicacao: string;
  motivos: string[];
}

export function simularComercial(visao: VisaoComercial, produto: ProdutoComercial, desconto: string, devolve: boolean): SimulacaoComercial {
  const r = simularVendaVendedor({
    precoTabela: paraDadoSeguro(produto.precoTabela, produto.statusPreco, "Preço de tabela"),
    desconto,
    limiteVendedor: visao.limiteVendedor,
    politicaVigente: visao.politicaVigente,
    produtoAtivo: true, // a projeção só devolve produtos ativos
    devolve,
    adicionalSemDevolucao: produto.statusAdicional
      ? paraDadoSeguro(produto.adicional, produto.statusAdicional, "Adicional sem devolução")
      : { valor: null, status: "pendente", motivo: "Sem regra de bateria usada vigente" },
  });
  const t = (v: { toFixed: () => string } | null) => (v === null ? null : v.toFixed());
  return {
    precoTabela: t(r.precoTabela),
    precoCobrado: t(r.precoCobrado),
    descontoReais: t(r.descontoReais),
    descontoEfetivo: t(r.descontoEfetivo),
    precoMinimoAutorizado: t(r.precoMinimoAutorizado),
    adicional: t(r.adicional),
    totalCobrado: t(r.totalCobrado),
    situacao: r.situacao,
    situacaoTitulo: SITUACOES_COMERCIAIS[r.situacao].titulo,
    situacaoExplicacao: SITUACOES_COMERCIAIS[r.situacao].explicacao,
    motivos: r.motivos,
  };
}
