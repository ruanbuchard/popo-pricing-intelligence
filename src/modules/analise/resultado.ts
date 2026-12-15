/**
 * DRE gerencial projetada (Fase 10): Supabase (sessão, RLS) → entrada do motor →
 * motor (DRE, simulação, sensibilidade) → texto decimal para a tela e para a IA.
 * Nada aqui calcula indicador: só lê, chama o motor e serializa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type AjustesSimulacao,
  type ChaveLinhaDRE,
  Decimal,
  type IndicadorDRE,
  type Qualidade,
  type ResultadoDRE,
  type StatusDado,
  ROTULOS_AJUSTES,
  VERSAO_DRE,
  analisarSensibilidade,
  evolucaoCustos,
  projetarResultado,
  simularResultadoEmpresarial,
  PREMISSA_GAO,
} from "@/modules/pricing-engine";
import { lerNumeroBR } from "@/modules/cadastros/validacao";
import {
  type ItemProjecaoDetalhe,
  type ProjecaoCarregada,
  type ProjecaoResumo,
  carregarHistoricoCustos,
  carregarProjecao,
  listarProjecoes,
} from "@/modules/dados/projecoes";
import { type Busca } from "./parametros-url";

type Texto = string | null;
const t = (v: Decimal | null | undefined): Texto => (v === null || v === undefined ? null : v.toFixed());

export interface LinhaDRETexto {
  chave: ChaveLinhaDRE;
  rotulo: string;
  tipo: "receita" | "deducao" | "subtotal";
  valor: Texto;
  percentualFaturamento: Texto;
  percentualReceitaLiquida: Texto;
  status: StatusDado;
  origem: string;
  faltantes: string[];
}
export interface IndicadorTexto {
  valor: Texto;
  qualidade: Qualidade;
  motivo: string | null;
}
export type ChaveIndicador = keyof ResultadoDRE["indicadores"];
export interface DRETexto {
  versao: string;
  modo: "consolidado" | "composicao";
  linhas: LinhaDRETexto[];
  indicadores: Record<ChaveIndicador, IndicadorTexto>;
  /** F10-R04: grau de alavancagem operacional. */
  alavancagem: { valor: string | null; situacao: "positivo" | "nulo" | "negativo" | "indisponivel"; razaoCalculada: string | null; explicacao: string; premissa: string };
  qualidade: Qualidade;
  erros: string[];
  avisos: string[];
}

export function dreParaTexto(r: ResultadoDRE): DRETexto {
  const ind = (i: IndicadorDRE): IndicadorTexto => ({ valor: t(i.valor), qualidade: i.qualidade, motivo: i.motivo });
  return {
    versao: r.versao,
    modo: r.modo,
    linhas: r.linhas.map((l) => ({
      chave: l.chave,
      rotulo: l.rotulo,
      tipo: l.tipo,
      valor: t(l.valor),
      percentualFaturamento: t(l.percentualFaturamento),
      percentualReceitaLiquida: t(l.percentualReceitaLiquida),
      status: l.status,
      origem: l.origem,
      faltantes: l.faltantes,
    })),
    indicadores: Object.fromEntries(Object.entries(r.indicadores).map(([k, v]) => [k, ind(v)])) as Record<ChaveIndicador, IndicadorTexto>,
    alavancagem: {
      valor: t(r.alavancagem.valor),
      situacao: r.alavancagem.situacao,
      razaoCalculada: t(r.alavancagem.razaoCalculada),
      explicacao: r.alavancagem.explicacao,
      premissa: PREMISSA_GAO,
    },
    qualidade: r.qualidade,
    erros: r.erros.map((e) => e.mensagem),
    avisos: r.avisos,
  };
}

// --------------------------------------------------------------- filtros da URL
export const CHAVES_AJUSTE = ["faturamento", "quantidade", "preco", "cmv", "despesasFixas", "despesasVariaveis", "taxasFinanceiras"] as const;
export type ChaveAjuste = (typeof CHAVES_AJUSTE)[number];
const PARAM: Record<ChaveAjuste, string> = {
  faturamento: "s_fat",
  quantidade: "s_qtd",
  preco: "s_preco",
  cmv: "s_cmv",
  despesasFixas: "s_fixas",
  despesasVariaveis: "s_var",
  taxasFinanceiras: "s_taxas",
};
export const PARAMETRO_AJUSTE = PARAM;

export interface FiltrosDRE {
  projecao: string | undefined;
  produto: string | undefined;
  /** Variações em % como digitadas (texto BR), para devolver ao formulário. */
  digitado: Partial<Record<ChaveAjuste, string>>;
  ajustes: AjustesSimulacao;
  erros: string[];
}

const um = (b: Busca, k: string): string => {
  const v = b[k];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function lerFiltrosDRE(b: Busca): FiltrosDRE {
  const erros: string[] = [];
  const projecao = um(b, "projecao");
  const produto = um(b, "produto");
  const digitado: FiltrosDRE["digitado"] = {};
  const ajustes: AjustesSimulacao = {};
  for (const k of CHAVES_AJUSTE) {
    const bruto = um(b, PARAM[k]);
    if (bruto === "") continue;
    digitado[k] = bruto;
    const n = lerNumeroBR(bruto);
    if (!n.ok || n.valor === null) {
      erros.push(`${ROTULOS_AJUSTES[k]}: variação inválida (use números como -10 ou 5,5).`);
      continue;
    }
    const pct = new Decimal(n.valor);
    if (pct.lte(-100) || pct.gt(500)) {
      erros.push(`${ROTULOS_AJUSTES[k]}: use uma variação entre −99,99% e 500%.`);
      continue;
    }
    ajustes[k] = pct.div(100).toFixed();
  }
  return {
    projecao: UUID.test(projecao) ? projecao : undefined,
    produto: UUID.test(produto) ? produto : undefined,
    digitado,
    ajustes,
    erros,
  };
}

// --------------------------------------------------------------- análise completa
export interface DiferencaTexto {
  chave: string;
  rotulo: string;
  inicial: Texto;
  simulado: Texto;
  diferenca: Texto;
  variacaoPercentual: Texto;
  emPontosPercentuais: boolean;
}
export interface CenarioTexto {
  codigo: string;
  rotulo: string;
  constantes: string;
  faturamento: Texto;
  margemContribuicao: Texto;
  resultadoOperacional: Texto;
  margemOperacional: Texto;
  pontoEquilibrio: Texto;
  margemSegurancaPercentual: Texto;
  motivo: string | null;
}
export interface AnaliseDRE {
  versao: string;
  projecao: ProjecaoResumo;
  dre: DRETexto;
  itens: ItemProjecaoDetalhe[];
  modalidades: { codigo: string; nome: string; participacao: string }[];
  criterioDespesasFixas: string;
  simulacao: { ativa: boolean; simulado: DRETexto; diferencas: DiferencaTexto[]; premissas: string[]; erros: string[] } | null;
  sensibilidade: CenarioTexto[];
}

export async function analisarProjecaoDRE(
  client: SupabaseClient,
  f: FiltrosDRE,
): Promise<{ projecoes: ProjecaoResumo[]; analise: AnaliseDRE | null }> {
  const projecoes = await listarProjecoes(client);
  const id = f.projecao && projecoes.some((p) => p.id === f.projecao) ? f.projecao : projecoes[0]?.id;
  if (!id) return { projecoes, analise: null };
  const c = await carregarProjecao(client, id);
  return { projecoes, analise: montarAnaliseDRE(c, f.ajustes) };
}

/** Parte pura: projeção carregada + variações → DRE, simulação e sensibilidade em texto. */
export function montarAnaliseDRE(c: ProjecaoCarregada, ajustes: AjustesSimulacao): AnaliseDRE {
  const dre = projetarResultado(c.entrada);
  const sim = Object.keys(ajustes).length > 0 ? simularResultadoEmpresarial(c.entrada, ajustes) : null;
  const sens = analisarSensibilidade(c.entrada);
  return {
    versao: VERSAO_DRE,
    projecao: c.projecao,
    dre: dreParaTexto(dre),
    itens: c.itens,
    modalidades: c.modalidades,
    criterioDespesasFixas: c.criterioDespesasFixas,
    simulacao: sim
      ? {
          ativa: true,
          simulado: dreParaTexto(sim.simulado),
          diferencas: sim.diferencas.map((d) => ({
            chave: d.chave,
            rotulo: d.rotulo,
            inicial: t(d.inicial),
            simulado: t(d.simulado),
            diferenca: t(d.diferenca),
            variacaoPercentual: t(d.variacaoPercentual),
            emPontosPercentuais: d.emPontosPercentuais,
          })),
          premissas: sim.premissas,
          erros: sim.erros.map((e) => e.mensagem),
        }
      : null,
    sensibilidade: sens.map((s) => ({
      codigo: s.codigo,
      rotulo: s.rotulo,
      constantes: s.constantes,
      faturamento: t(s.resultado.indicadores.faturamento.valor),
      margemContribuicao: t(s.resultado.indicadores.margemContribuicao.valor),
      resultadoOperacional: t(s.resultado.indicadores.resultadoOperacional.valor),
      margemOperacional: t(s.resultado.indicadores.margemOperacional.valor),
      pontoEquilibrio: t(s.resultado.indicadores.pontoEquilibrio.valor),
      margemSegurancaPercentual: t(s.resultado.indicadores.margemSegurancaPercentual.valor),
      motivo: s.resultado.indicadores.pontoEquilibrio.motivo,
    })),
  };
}

export interface PontoEvolucaoTexto {
  tipo: "aquisicao" | "reposicao";
  vigenciaInicio: string;
  custo: Texto;
  status: StatusDado;
  variacao: Texto;
  variacaoPercentual: Texto;
}

export async function evolucaoCustosProduto(client: SupabaseClient, produtoId: string): Promise<PontoEvolucaoTexto[]> {
  const registros = await carregarHistoricoCustos(client, produtoId);
  return (["aquisicao", "reposicao"] as const).flatMap((tipo) =>
    evolucaoCustos(registros.filter((r) => r.tipo === tipo).map((r) => ({ vigenciaInicio: r.vigenciaInicio, custo: r.custo }))).map((v) => ({
      tipo,
      vigenciaInicio: v.vigenciaInicio,
      custo: t(v.custo),
      status: v.status,
      variacao: t(v.variacao),
      variacaoPercentual: t(v.variacaoPercentual),
    })),
  );
}
