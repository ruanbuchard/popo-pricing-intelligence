/**
 * Fase 11: análises de Rentabilidade e de ROI e investimentos para as telas e para a IA.
 * Tudo sai do motor; aqui só se carrega, se combina e se converte para texto.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type AjustesInvestimento,
  type ResultadoInvestimento,
  type StatusDado,
  ATIVOS_OPERACIONAIS,
  PASSIVOS_OPERACIONAIS,
  Decimal,
  VERSAO_INVESTIMENTOS,
  VERSAO_RENTABILIDADE,
  analisarInvestimento,
  aplicarAjustesInvestimento,
  calcularCapitalOperacional,
  calcularRentabilidade,
  capitalBase,
  compararInvestimentos,
  projetarResultado,
} from "@/modules/pricing-engine";
import { lerNumeroBR } from "@/modules/cadastros/validacao";
import { type RegistroCapital, type RegistroInvestimento, CATEGORIAS_INVESTIMENTO, COLUNA_ATIVO, COLUNA_PASSIVO, listarCapital, listarInvestimentos } from "@/modules/dados/capital-investimentos";
import { type ProjecaoResumo, carregarProjecao, listarProjecoes } from "@/modules/dados/projecoes";
import { type Busca } from "./parametros-url";

type Texto = string | null;
const t = (v: Decimal | null | undefined): Texto => (v === null || v === undefined ? null : v.toFixed());
const um = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Rentabilidade
// ---------------------------------------------------------------------------

export interface PosicaoCapitalTexto {
  id: string;
  momento: RegistroCapital["momento"];
  modo: RegistroCapital["modo"];
  criterio: string;
  status: StatusDado;
  origem: string;
  dataReferencia: string;
  responsavel: string;
  componentes: Array<{ chave: string; rotulo: string; tipo: "ativo" | "passivo"; valor: Texto }>;
  totalAtivos: Texto;
  totalPassivos: Texto;
  capital: Texto;
  faltantes: string[];
  erros: string[];
}

export interface AnaliseRentabilidade {
  versao: string;
  projecao: ProjecaoResumo;
  segmento: string;
  posicoes: PosicaoCapitalTexto[];
  capitalBase: { valor: Texto; tipo: "medio" | "referencia" | null; descricao: string; status: StatusDado; faltantes: string[]; erros: string[] };
  faturamento: Texto;
  margemContribuicao: Texto;
  resultadoOperacional: Texto;
  margemOperacional: Texto;
  giroCapital: Texto;
  retornoOperacional: Texto;
  retornoAnualSimples: Texto;
  decomposicaoConfere: boolean | null;
  qualidadeDRE: StatusDado;
  premissas: string[];
  motivo: string | null;
}

function posicaoTexto(r: RegistroCapital): PosicaoCapitalTexto {
  const c = calcularCapitalOperacional(r.entrada);
  return {
    id: r.id,
    momento: r.momento,
    modo: r.modo,
    criterio: r.criterio,
    status: r.status,
    origem: r.origem,
    dataReferencia: r.dataReferencia,
    responsavel: r.responsavel,
    componentes:
      r.modo === "consolidado"
        ? [{ chave: "capital_consolidado", rotulo: "Capital operacional informado (consolidado)", tipo: "ativo", valor: r.valores.capital_consolidado ?? null }]
        : [
            ...ATIVOS_OPERACIONAIS.map((a) => ({ chave: a.chave, rotulo: a.rotulo, tipo: "ativo" as const, valor: r.valores[COLUNA_ATIVO[a.chave]] ?? null })),
            ...PASSIVOS_OPERACIONAIS.map((p) => ({ chave: p.chave, rotulo: p.rotulo, tipo: "passivo" as const, valor: r.valores[COLUNA_PASSIVO[p.chave]] ?? null })),
          ],
    totalAtivos: t(c.totalAtivos),
    totalPassivos: t(c.totalPassivos),
    capital: t(c.capitalOperacional),
    faltantes: c.faltantes,
    erros: c.erros,
  };
}

/** Escolhe a base: início + fim (capital médio) ou uma posição de referência do MESMO mês. */
export function montarRentabilidade(projecao: ProjecaoResumo, dre: ReturnType<typeof projetarResultado>, registros: RegistroCapital[], segmento = "baterias"): AnaliseRentabilidade {
  const doMes = registros.filter((r) => r.ativo && r.segmento === segmento && r.competencia === projecao.competencia);
  const inicio = doMes.find((r) => r.momento === "inicio");
  const fim = doMes.find((r) => r.momento === "fim");
  const referencia = doMes.find((r) => r.momento === "referencia");
  const calc = (r?: RegistroCapital) => (r ? calcularCapitalOperacional(r.entrada) : null);
  const base = inicio && fim ? capitalBase(calc(inicio), calc(fim)) : capitalBase(calc(referencia ?? inicio ?? fim), null);
  const usados = inicio && fim ? [inicio, fim] : [referencia ?? inicio ?? fim].filter((x): x is RegistroCapital => !!x);
  const ind = dre.indicadores;
  const r = calcularRentabilidade({
    faturamento: ind.faturamento.valor,
    margemContribuicao: ind.margemContribuicao.valor,
    resultadoOperacional: ind.resultadoOperacional.valor,
    capital: base,
  });
  const premissas = [...r.premissas, "Capital e DRE do mesmo segmento e do mesmo mês; capital de outro mês nunca é usado automaticamente."];
  return {
    versao: VERSAO_RENTABILIDADE,
    projecao,
    segmento,
    posicoes: usados.map(posicaoTexto),
    capitalBase: { valor: t(base.valor), tipo: base.tipo, descricao: base.descricao, status: base.status, faltantes: base.faltantes, erros: base.erros },
    faturamento: t(ind.faturamento.valor),
    margemContribuicao: t(ind.margemContribuicao.valor),
    resultadoOperacional: t(ind.resultadoOperacional.valor),
    margemOperacional: t(r.margemOperacional),
    giroCapital: t(r.giroCapital),
    retornoOperacional: t(r.retornoOperacional),
    retornoAnualSimples: t(r.retornoAnualSimples),
    decomposicaoConfere: r.decomposicaoConfere,
    qualidadeDRE: dre.qualidade.status,
    premissas,
    motivo: r.motivo,
  };
}

export async function analisarRentabilidade(client: SupabaseClient, projecaoId?: string): Promise<{ projecoes: ProjecaoResumo[]; analise: AnaliseRentabilidade | null }> {
  const projecoes = await listarProjecoes(client);
  // Sem escolha explícita, abre a primeira projeção que tem capital informado
  // no mesmo mês; sem nenhuma, a primeira da lista (o retorno fica indisponível).
  let id = projecaoId && projecoes.some((p) => p.id === projecaoId) ? projecaoId : undefined;
  if (!id) {
    const meses = new Set((await listarCapital(client)).filter((r) => r.ativo && r.segmento === "baterias").map((r) => r.competencia));
    id = (projecoes.find((p) => meses.has(p.competencia)) ?? projecoes[0])?.id;
  }
  if (!id) return { projecoes, analise: null };
  const c = await carregarProjecao(client, id);
  const registros = await listarCapital(client, { segmento: "baterias", competencia: c.projecao.competencia });
  return { projecoes, analise: montarRentabilidade(c.projecao, projetarResultado(c.entrada), registros) };
}

// ---------------------------------------------------------------------------
// ROI e investimentos
// ---------------------------------------------------------------------------

export interface IndicadoresInvestimentoTexto {
  investimentoTotal: Texto;
  beneficioLiquidoAcumulado: Texto;
  ganhoLiquido: Texto;
  roi: Texto;
  paybackPeriodo: number | null;
  paybackInterpolado: Texto;
  paybackMensagem: string | null;
  paybackDescontadoPeriodo: number | null;
  paybackDescontadoMensagem: string | null;
  vpl: Texto;
  taxaPeriodo: Texto;
  tir: Texto;
  tirAnualEquivalente: Texto;
  tirSituacao: string;
  tirMensagem: string;
  tirCandidatas: string[];
  fluxos: string[];
  acumulado: string[];
  erros: string[];
  avisos: string[];
  premissas: string[];
}

export function investimentoParaTexto(r: ResultadoInvestimento): IndicadoresInvestimentoTexto {
  return {
    investimentoTotal: t(r.investimentoTotal),
    beneficioLiquidoAcumulado: t(r.beneficioLiquidoAcumulado),
    ganhoLiquido: t(r.ganhoLiquido),
    roi: t(r.roi),
    paybackPeriodo: r.paybackSimples.periodo,
    paybackInterpolado: t(r.paybackSimples.interpolado),
    paybackMensagem: r.paybackSimples.mensagem,
    paybackDescontadoPeriodo: r.paybackDescontado?.periodo ?? null,
    paybackDescontadoMensagem: r.paybackDescontado?.mensagem ?? null,
    vpl: t(r.vpl),
    taxaPeriodo: t(r.taxaPeriodo),
    tir: t(r.tir.valor),
    tirAnualEquivalente: t(r.tir.anualEquivalente),
    tirSituacao: r.tir.situacao,
    tirMensagem: r.tir.mensagem,
    tirCandidatas: r.tir.candidatas.map((c) => c.toFixed()),
    fluxos: r.fluxos.map((f) => f.toFixed()),
    acumulado: r.acumulado.map((f) => f.toFixed()),
    erros: r.erros,
    avisos: r.avisos,
    premissas: r.premissas,
  };
}

export interface ProjetoTexto {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  categoriaRotulo: string;
  descricao: string | null;
  horizonte: number;
  periodicidade: "mensal" | "anual";
  modoFluxo: "constante" | "variavel";
  tmaInformada: Texto;
  tmaPeriodicidade: "mensal" | "anual";
  premissasProjeto: string | null;
  status: StatusDado;
  origem: string;
  responsavel: string;
  dataReferencia: string;
  ativo: boolean;
  indicadores: IndicadoresInvestimentoTexto;
}

export interface FiltrosInvestimento {
  projeto: string | undefined;
  comparar: string[];
  ajustes: AjustesInvestimento;
  digitado: Partial<Record<"s_inv" | "s_ben" | "s_cus" | "s_atr" | "s_tma", string>>;
  erros: string[];
}

/** Lê a seleção e as variações da URL (percentuais digitados em formato brasileiro). */
export function lerFiltrosInvestimento(b: Busca): FiltrosInvestimento {
  const erros: string[] = [];
  const projeto = um(b.projeto);
  const comparar = (Array.isArray(b.comparar) ? b.comparar : b.comparar ? [b.comparar] : []).filter((x) => UUID.test(x)).slice(0, 4);
  const ajustes: AjustesInvestimento = {};
  const digitado: FiltrosInvestimento["digitado"] = {};
  const pct = (k: "s_inv" | "s_ben" | "s_cus" | "s_tma", alvo: "investimento" | "beneficios" | "custos" | "tma", nome: string) => {
    const v = um(b[k])?.trim();
    if (!v) return;
    digitado[k] = v;
    const l = lerNumeroBR(v);
    if (!l.ok || l.valor === null) return erros.push(`${nome}: valor inválido.`);
    ajustes[alvo] = new Decimal(l.valor).div(100).toFixed();
  };
  pct("s_inv", "investimento", "Investimento inicial");
  pct("s_ben", "beneficios", "Benefícios");
  pct("s_cus", "custos", "Custos incrementais");
  pct("s_tma", "tma", "Nova TMA");
  const atr = um(b.s_atr)?.trim();
  if (atr) {
    digitado.s_atr = atr;
    if (!/^\d{1,2}$/.test(atr)) erros.push("Atraso: use um número inteiro de períodos.");
    else ajustes.atraso = Number.parseInt(atr, 10);
  }
  return { projeto: projeto && UUID.test(projeto) ? projeto : undefined, comparar, ajustes, digitado, erros };
}

export interface AnaliseInvestimentos {
  versao: string;
  projetos: ProjetoTexto[];
  selecionado: ProjetoTexto | null;
  simulacao: { indicadores: IndicadoresInvestimentoTexto; premissas: string[]; erros: string[] } | null;
  comparacao: { projetos: ProjetoTexto[]; avisos: string[] } | null;
}

function projetoTexto(r: RegistroInvestimento): ProjetoTexto {
  return {
    id: r.id,
    codigo: r.codigo,
    nome: r.nome,
    categoria: r.categoria,
    categoriaRotulo: CATEGORIAS_INVESTIMENTO[r.categoria] ?? r.categoria,
    descricao: r.descricao,
    horizonte: r.horizonte,
    periodicidade: r.periodicidade,
    modoFluxo: r.modoFluxo,
    tmaInformada: r.valores.tma ?? null,
    tmaPeriodicidade: r.tmaPeriodicidade,
    premissasProjeto: r.premissas,
    status: r.status,
    origem: r.origem,
    responsavel: r.responsavel,
    dataReferencia: r.dataReferencia,
    ativo: r.ativo,
    indicadores: investimentoParaTexto(analisarInvestimento(r.entrada)),
  };
}

/** Parte pura: registros + filtros → indicadores, simulação e comparação. */
export function montarAnaliseInvestimentos(registros: RegistroInvestimento[], f: FiltrosInvestimento): AnaliseInvestimentos {
  const ativos = registros.filter((r) => r.ativo);
  const projetos = registros.map(projetoTexto);
  const reg = ativos.find((r) => r.id === f.projeto) ?? ativos[0];
  const selecionado = reg ? projetos.find((p) => p.id === reg.id)! : null;
  let simulacao: AnaliseInvestimentos["simulacao"] = null;
  if (reg && Object.keys(f.ajustes).length) {
    const a = aplicarAjustesInvestimento(reg.entrada, f.ajustes);
    const r = analisarInvestimento(a.entrada);
    simulacao = { indicadores: investimentoParaTexto(r), premissas: a.premissas, erros: [...f.erros, ...a.erros, ...r.erros] };
  }
  const ids = f.comparar.length >= 2 ? f.comparar : [];
  const comp = ativos.filter((r) => ids.includes(r.id));
  const comparacao =
    comp.length >= 2
      ? {
          projetos: comp.map((r) => projetos.find((p) => p.id === r.id)!),
          avisos: compararInvestimentos(comp.map((r) => ({ codigo: r.codigo, nome: r.nome, resultado: analisarInvestimento(r.entrada), tmaInformada: r.valores.tma ?? null }))),
        }
      : null;
  return { versao: VERSAO_INVESTIMENTOS, projetos, selecionado, simulacao, comparacao };
}

export async function analisarInvestimentos(client: SupabaseClient, f: FiltrosInvestimento): Promise<AnaliseInvestimentos> {
  return montarAnaliseInvestimentos(await listarInvestimentos(client), f);
}
