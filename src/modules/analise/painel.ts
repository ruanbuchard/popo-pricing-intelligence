/**
 * Fase 07: dados do dashboard de inteligência financeira.
 * Lê os cadastros (RLS: só Administrador e Gestor), monta as entradas do motor
 * para cada bateria ativa e delega TODOS os cálculos a montarPainel (motor).
 * Aqui só há leitura, filtro e conversão para texto decimal sem perda.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type BaseCusto,
  CLASSIFICACOES,
  type ClassificacaoPreco,
  type Decimal,
  type OrdemRanking,
  type ProdutoParaPainel,
  type Qualidade,
  type SinalContribuicao,
  VERSAO_MOTOR,
  montarPainel,
  ordenarRanking,
  selecionarBaseCusto,
} from "@/modules/pricing-engine";
import { carregarParametrosProduto } from "@/modules/dados/parametros";
import { type Busca } from "./parametros-url";
import { type CondicaoResumo, HIPOTESES, LIMITACOES, listarCondicoes } from "./precificacao";

type Texto = string | null;
const t = (v: Decimal | null | undefined): Texto => (v === null || v === undefined ? null : v.toFixed());

export const CATEGORIAS: Record<string, string> = { automotiva: "Automotiva", motocicleta: "Motocicleta", pesada: "Pesada", estacionaria: "Estacionária" };
export const ORDENS: Record<OrdemRanking, string> = {
  risco: "Maior risco financeiro",
  reajuste: "Maior reajuste necessário",
  menor_margem: "Menor margem de contribuição",
  maior_margem: "Maior margem de contribuição",
};

export interface FiltrosPainel {
  data: string;
  condicao: string | undefined;
  base: BaseCusto | undefined;
  categoria: string | undefined;
  fornecedor: string | undefined;
  ordem: OrdemRanking;
  erros: string[];
}

const um = (b: Busca, k: string): string => {
  const v = b[k];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function lerFiltrosPainel(b: Busca, hoje: string): FiltrosPainel {
  const erros: string[] = [];
  const data = um(b, "data");
  const dataOk = /^\d{4}-\d{2}-\d{2}$/.test(data) && !Number.isNaN(Date.parse(`${data}T00:00:00Z`));
  if (data !== "" && !dataOk) erros.push("Data de referência inválida: usamos a data de hoje.");
  const base = um(b, "base");
  const condicao = um(b, "condicao");
  const categoria = um(b, "categoria");
  const fornecedor = um(b, "fornecedor");
  const ordem = um(b, "ordem");
  return {
    data: dataOk ? data : hoje,
    base: base === "aquisicao" || base === "reposicao" ? base : undefined,
    condicao: /^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(condicao) ? condicao : undefined,
    categoria: categoria in CATEGORIAS ? categoria : undefined,
    fornecedor: UUID.test(fornecedor) ? fornecedor.toLowerCase() : undefined,
    ordem: ordem in ORDENS ? (ordem as OrdemRanking) : "risco",
    erros,
  };
}

/** Produto no formato serializável (texto decimal, sem perda de precisão). */
export interface ProdutoPainelTexto {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  fornecedor: string | null;
  custo: Texto;
  precoAtual: Texto;
  equilibrioOperacional: Texto;
  precoAlvo: Texto;
  margemContribuicao: Texto;
  margemContribuicaoPercentual: Texto;
  resultadoOperacional: Texto;
  reajusteNecessario: Texto;
  abaixoEquilibrio: boolean | null;
  abaixoAlvo: boolean | null;
  sinalContribuicao: SinalContribuicao | null;
  classificacao: ClassificacaoPreco;
  classificacaoTitulo: string;
  margemPorDesconto: Texto[];
  faltantes: string[];
  qualidade: Qualidade;
}

/**
 * Estrutura consolidada do dashboard (seção 8): é o que a futura IA vai
 * INTERPRETAR. Todos os números já vêm calculados pelo motor, como texto decimal.
 */
export interface DashboardConsolidado {
  versaoMotor: string;
  geradoEm: string;
  natureza: string;
  contexto: {
    dataReferencia: string;
    modalidade: { codigo: string; nome: string; ehReferencia: boolean };
    modalidadeReferencia: string | null;
    baseCusto: BaseCusto;
    baseCustoMetas: BaseCusto | null;
    categoria: string | null;
    fornecedor: { id: string; nome: string } | null;
  };
  indicadores: {
    produtosAtivos: number;
    produtosComPendencias: number;
    abaixoEquilibrio: { quantidade: number; avaliados: number };
    abaixoAlvo: { quantidade: number; avaliados: number };
    margemContribuicaoMedia: { valor: Texto; considerados: number; excluidos: number; metodo: string; qualidade: Qualidade | null };
    reajusteMedio: { valor: Texto; considerados: number; excluidos: number; metodo: string; qualidade: Qualidade | null };
    observacao: string;
  };
  distribuicao: Array<{ classificacao: ClassificacaoPreco; titulo: string; quantidade: number }>;
  descontos: { considerados: number; excluidos: number; metodo: string; cenarios: Array<{ desconto: string; margemContribuicaoMedia: Texto }> };
  produtos: ProdutoPainelTexto[];
  ranking: { ordem: OrdemRanking; codigos: string[] };
  alertas: Array<{ tipo: string; gravidade: string; titulo: string; descricao: string; produtos: string[] }>;
  faltantes: Array<{ produto: string; itens: string[] }>;
  hipoteses: string[];
  limitacoes: string[];
}

export interface OpcoesFiltro {
  condicoes: CondicaoResumo[];
  fornecedores: Array<{ id: string; nome: string }>;
}

export async function carregarDashboard(client: SupabaseClient, f: FiltrosPainel): Promise<{ painel: DashboardConsolidado; opcoes: OpcoesFiltro }> {
  const [condicoes, fornecedoresQ, politicaQ] = await Promise.all([
    listarCondicoes(client, f.data),
    client.from("fornecedores").select("id,nome").eq("ativo", true).order("nome"),
    client
      .from("politicas_preco")
      .select("base_custo,condicao_pagamento_referencia")
      .lte("vigencia_inicio", f.data)
      .or(`vigencia_fim.is.null,vigencia_fim.gte.${f.data}`)
      .limit(1),
  ]);
  if (fornecedoresQ.error) throw new Error(`Falha ao ler fornecedores: ${fornecedoresQ.error.message}`);
  if (politicaQ.error) throw new Error(`Falha ao ler as metas: ${politicaQ.error.message}`);
  const politica = politicaQ.data?.[0] as { base_custo: BaseCusto | null; condicao_pagamento_referencia: string | null } | undefined;
  const referencia = politica?.condicao_pagamento_referencia ?? null;
  const codigo = f.condicao && condicoes.some((c) => c.codigo === f.condicao) ? f.condicao : (referencia ?? condicoes[0]?.codigo ?? "");
  const baseMetas = politica?.base_custo ?? null;
  const base: BaseCusto = f.base ?? baseMetas ?? "aquisicao";
  const fornecedores = (fornecedoresQ.data ?? []) as Array<{ id: string; nome: string }>;

  let q = client.from("produtos").select("id,codigo,marca,modelo,categoria,fornecedor_id,fornecedor:fornecedores(nome)").eq("ativo", true).order("codigo");
  if (f.categoria) q = q.eq("categoria", f.categoria);
  if (f.fornecedor) q = q.eq("fornecedor_id", f.fornecedor);
  const { data: prods, error } = await q;
  if (error) throw new Error(`Falha ao ler as baterias: ${error.message}`);
  const lista = (prods ?? []) as unknown as Array<{ id: string; codigo: string; marca: string; modelo: string; categoria: string; fornecedor: { nome: string } | null }>;

  const entradas: ProdutoParaPainel[] = await Promise.all(
    lista.map(async (p) => {
      const par = await carregarParametrosProduto(client, p.id, f.data, codigo || undefined);
      const custo = selecionarBaseCusto(base, { aquisicao: par.custoAquisicao, reposicao: par.custoReposicao });
      return {
        id: p.id,
        codigo: p.codigo,
        nome: `${p.marca} ${p.modelo}`,
        categoria: p.categoria,
        fornecedor: p.fornecedor?.nome ?? null,
        entradas: { ...par.entradasPreco, custo, precoTabela: par.precoTabela },
      };
    }),
  );

  const r = montarPainel(entradas);
  const ranking = ordenarRanking(r.produtos, f.ordem);
  const cond = condicoes.find((c) => c.codigo === codigo);
  const produtos: ProdutoPainelTexto[] = ranking.map((p) => ({
    id: p.id,
    codigo: p.codigo,
    nome: p.nome,
    categoria: p.categoria,
    fornecedor: p.fornecedor,
    custo: t(p.custo),
    precoAtual: t(p.precoAtual),
    equilibrioOperacional: t(p.equilibrioOperacional),
    precoAlvo: t(p.precoAlvo),
    margemContribuicao: t(p.margemContribuicao),
    margemContribuicaoPercentual: t(p.margemContribuicaoPercentual),
    resultadoOperacional: t(p.resultadoOperacional),
    reajusteNecessario: t(p.reajusteNecessario),
    abaixoEquilibrio: p.abaixoEquilibrio,
    abaixoAlvo: p.abaixoAlvo,
    sinalContribuicao: p.analise.sinalContribuicao,
    classificacao: p.classificacao,
    classificacaoTitulo: CLASSIFICACOES[p.classificacao].titulo,
    margemPorDesconto: p.margemPorDesconto.map(t),
    faltantes: p.faltantes,
    qualidade: p.qualidade,
  }));
  const i = r.indicadores;
  const painel: DashboardConsolidado = {
    versaoMotor: VERSAO_MOTOR,
    geradoEm: new Date().toISOString(),
    natureza: "Simulação com os parâmetros cadastrados (dados fictícios). Não é faturamento, lucro nem resultado realizado.",
    contexto: {
      dataReferencia: f.data,
      modalidade: { codigo, nome: cond?.nome ?? codigo, ehReferencia: codigo === referencia },
      modalidadeReferencia: referencia,
      baseCusto: base,
      baseCustoMetas: baseMetas,
      categoria: f.categoria ?? null,
      fornecedor: f.fornecedor ? { id: f.fornecedor, nome: fornecedores.find((x) => x.id === f.fornecedor)?.nome ?? f.fornecedor } : null,
    },
    indicadores: {
      produtosAtivos: i.produtosAtivos,
      produtosComPendencias: i.produtosComPendencias,
      abaixoEquilibrio: i.abaixoEquilibrio,
      abaixoAlvo: i.abaixoAlvo,
      margemContribuicaoMedia: {
        valor: t(i.margemContribuicaoMedia.valor),
        considerados: i.margemContribuicaoMedia.considerados,
        excluidos: i.margemContribuicaoMedia.excluidos,
        metodo: "Média aritmética simples das margens de contribuição % no preço de tabela. Não ponderada por vendas.",
        qualidade: i.margemContribuicaoMedia.qualidade,
      },
      reajusteMedio: {
        valor: t(i.reajusteMedio.valor),
        considerados: i.reajusteMedio.considerados,
        excluidos: i.reajusteMedio.excluidos,
        metodo: "Média aritmética simples de (preço-alvo − preço atual) ÷ preço atual, só entre produtos com preço atual abaixo do alvo e dados suficientes.",
        qualidade: i.reajusteMedio.qualidade,
      },
      observacao: "Os cards não são exclusivos: um produto abaixo do equilíbrio operacional também está abaixo do preço-alvo.",
    },
    distribuicao: r.distribuicao.map((d) => ({ ...d, titulo: CLASSIFICACOES[d.classificacao].titulo })),
    descontos: {
      considerados: r.descontos.considerados,
      excluidos: r.descontos.excluidos,
      metodo: "Média aritmética simples da margem de contribuição % do mesmo conjunto de produtos em cada desconto, na mesma base de custo e modalidade. Não é perda realizada.",
      cenarios: r.descontos.cenarios.map((c) => ({ desconto: c.desconto, margemContribuicaoMedia: t(c.margemContribuicaoMedia) })),
    },
    produtos,
    ranking: { ordem: f.ordem, codigos: produtos.map((p) => p.codigo) },
    alertas: r.alertas,
    faltantes: produtos.filter((p) => p.faltantes.length).map((p) => ({ produto: p.codigo, itens: p.faltantes })),
    hipoteses: HIPOTESES,
    limitacoes: [
      ...LIMITACOES,
      "Sem dados de volume vendido: médias e contagens tratam cada bateria com o mesmo peso e não representam a rentabilidade global da empresa.",
      "Os eventuais efeitos econômicos da bateria usada ainda não foram validados e não entram nestes indicadores.",
    ],
  };
  return { painel, opcoes: { condicoes, fornecedores } };
}
