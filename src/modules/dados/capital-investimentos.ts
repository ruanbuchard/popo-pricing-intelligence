/**
 * Fase 11: leitura do capital operacional e dos projetos de investimento.
 * Converte linhas do banco (valores como texto) para as entradas do motor.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type ChaveAtivo,
  type ChavePassivo,
  type Dado,
  type EntradaCapital,
  type EntradaInvestimento,
  type Periodicidade,
  type StatusDado,
} from "@/modules/pricing-engine";
import { lerStatus, paraDadoSeguro, selecionarComTexto } from "./numerico";
import { ler } from "./parametros";

const COLS_CAPITAL = ["capital_consolidado", "estoque", "contas_receber", "disponibilidades", "equipamentos", "instalacoes", "veiculos", "outros_ativos", "fornecedores", "outros_passivos"] as const;
const COLS_Q = ["status_dado", "origem", "data_referencia", "responsavel", "observacoes"];

export const COLUNA_ATIVO: Record<ChaveAtivo, string> = {
  estoque: "estoque",
  contasReceber: "contas_receber",
  disponibilidades: "disponibilidades",
  equipamentos: "equipamentos",
  instalacoes: "instalacoes",
  veiculos: "veiculos",
  outrosAtivos: "outros_ativos",
};
export const COLUNA_PASSIVO: Record<ChavePassivo, string> = { fornecedores: "fornecedores", outrosPassivos: "outros_passivos" };

export interface RegistroCapital {
  id: string;
  segmento: string;
  competencia: string;
  momento: "inicio" | "fim" | "referencia";
  modo: "consolidado" | "detalhado";
  criterio: string;
  status: StatusDado;
  origem: string;
  dataReferencia: string;
  responsavel: string;
  observacoes: string | null;
  ativo: boolean;
  /** Valores gravados, como texto decimal (null = em branco). */
  valores: Record<string, string | null>;
  entrada: EntradaCapital;
}

function paraRegistro(l: Record<string, unknown>): RegistroCapital {
  const status = lerStatus(l.status_dado) ?? "pendente";
  const valores: Record<string, string | null> = {};
  for (const c of COLS_CAPITAL) valores[c] = l[c] === null || l[c] === undefined ? null : String(l[c]);
  const dado = (c: string): Dado => (valores[c] === null ? { valor: null, status: "pendente" } : paraDadoSeguro(valores[c], status, c));
  const modo = l.modo === "consolidado" ? "consolidado" : "detalhado";
  const entrada: EntradaCapital =
    modo === "consolidado"
      ? { modo, capitalInformado: dado("capital_consolidado") }
      : {
          modo,
          ativos: Object.fromEntries(Object.entries(COLUNA_ATIVO).map(([k, c]) => [k, dado(c)])) as Record<ChaveAtivo, Dado>,
          passivos: Object.fromEntries(Object.entries(COLUNA_PASSIVO).map(([k, c]) => [k, dado(c)])) as Record<ChavePassivo, Dado>,
        };
  return {
    id: String(l.id),
    segmento: String(l.segmento),
    competencia: String(l.competencia),
    momento: l.momento === "inicio" ? "inicio" : l.momento === "fim" ? "fim" : "referencia",
    modo,
    criterio: String(l.criterio_avaliacao),
    status,
    origem: String(l.origem),
    dataReferencia: String(l.data_referencia),
    responsavel: String(l.responsavel),
    observacoes: typeof l.observacoes === "string" ? l.observacoes : null,
    ativo: l.ativo === true,
    valores,
    entrada,
  };
}

export async function listarCapital(client: SupabaseClient, filtro?: { segmento: string; competencia: string }): Promise<RegistroCapital[]> {
  let q = client
    .from("capital_operacional")
    .select(selecionarComTexto([...COLS_CAPITAL], ["id", "segmento", "competencia", "momento", "modo", "criterio_avaliacao", "ativo", ...COLS_Q]))
    .order("ativo", { ascending: false })
    .order("competencia", { ascending: false })
    .order("momento");
  if (filtro) q = q.eq("segmento", filtro.segmento).eq("competencia", filtro.competencia).eq("ativo", true);
  return (await ler(q)).map(paraRegistro);
}

// ---------------------------------------------------------------------------
// Investimentos
// ---------------------------------------------------------------------------

const COLS_INV = ["investimento_inicial", "capital_giro_adicional", "beneficio_constante", "custo_constante", "valor_residual", "tma"] as const;

export const CATEGORIAS_INVESTIMENTO: Record<string, string> = {
  marketing: "Campanha de marketing",
  equipamentos: "Aquisição de equipamentos",
  tecnologia: "Tecnologia",
  expansao: "Expansão operacional",
  reducao_custos: "Redução de custos",
  outros: "Outros",
};

export interface RegistroInvestimento {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string | null;
  dataInicio: string;
  horizonte: number;
  periodicidade: Periodicidade;
  modoFluxo: "constante" | "variavel";
  tmaPeriodicidade: Periodicidade;
  premissas: string | null;
  status: StatusDado;
  origem: string;
  dataReferencia: string;
  responsavel: string;
  ativo: boolean;
  valores: Record<string, string | null>;
  fluxos: Array<{ periodo: number; beneficio: string; custo: string }>;
  entrada: EntradaInvestimento;
}

function paraInvestimento(l: Record<string, unknown>, fluxos: RegistroInvestimento["fluxos"]): RegistroInvestimento {
  const valores: Record<string, string | null> = {};
  for (const c of COLS_INV) valores[c] = l[c] === null || l[c] === undefined ? null : String(l[c]);
  const horizonte = Number(l.horizonte);
  const periodicidade: Periodicidade = l.periodicidade === "anual" ? "anual" : "mensal";
  const modoFluxo = l.modo_fluxo === "variavel" ? "variavel" : "constante";
  const status = lerStatus(l.status_dado) ?? "pendente";
  // Ausente não vira zero: período sem fluxo cadastrado fica como texto vazio e o motor recusa.
  const periodos = Array.from({ length: horizonte }, (_, i) => {
    if (modoFluxo === "constante") return { beneficio: valores.beneficio_constante ?? "", custo: valores.custo_constante ?? "" };
    const f = fluxos.find((x) => x.periodo === i + 1);
    return f ? { beneficio: f.beneficio, custo: f.custo } : { beneficio: "", custo: "" };
  });
  return {
    id: String(l.id),
    codigo: String(l.codigo),
    nome: String(l.nome),
    categoria: String(l.categoria),
    descricao: typeof l.descricao === "string" ? l.descricao : null,
    dataInicio: String(l.data_inicio),
    horizonte,
    periodicidade,
    modoFluxo,
    tmaPeriodicidade: l.tma_periodicidade === "anual" ? "anual" : "mensal",
    premissas: typeof l.premissas === "string" ? l.premissas : null,
    status,
    origem: String(l.origem),
    dataReferencia: String(l.data_referencia),
    responsavel: String(l.responsavel),
    ativo: l.ativo === true,
    valores,
    fluxos,
    entrada: {
      investimentoInicial: valores.investimento_inicial,
      capitalGiroAdicional: valores.capital_giro_adicional,
      periodicidade,
      periodos,
      valorResidual: valores.valor_residual,
      tma: valores.tma,
      tmaPeriodicidade: l.tma_periodicidade === "anual" ? "anual" : "mensal",
      status: [status],
    },
  };
}

export async function listarInvestimentos(client: SupabaseClient, somenteAtivos = false): Promise<RegistroInvestimento[]> {
  let q = client
    .from("investimentos")
    .select(
      selecionarComTexto([...COLS_INV], [
        "id", "codigo", "nome", "categoria", "descricao", "data_inicio", "horizonte", "periodicidade", "modo_fluxo", "tma_periodicidade",
        "premissas", "status_dado", "origem", "data_referencia", "responsavel", "ativo",
      ]),
    )
    .order("ativo", { ascending: false })
    .order("codigo");
  if (somenteAtivos) q = q.eq("ativo", true);
  const linhas = await ler(q);
  const ids = linhas.map((l) => String(l.id));
  const fluxos = ids.length
    ? await ler(client.from("investimento_fluxos").select(selecionarComTexto(["beneficio", "custo"], ["investimento_id", "periodo"])).in("investimento_id", ids).order("periodo"))
    : [];
  return linhas.map((l) =>
    paraInvestimento(
      l,
      fluxos.filter((f) => f.investimento_id === l.id).map((f) => ({ periodo: Number(f.periodo), beneficio: String(f.beneficio), custo: String(f.custo) })),
    ),
  );
}
