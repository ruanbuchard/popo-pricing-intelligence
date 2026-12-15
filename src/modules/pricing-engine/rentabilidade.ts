/**
 * Fase 11: capital operacional e rentabilidade operacional (código puro).
 *
 * - Capital operacional líquido = ativos operacionais − passivos operacionais.
 *   Não é capital social, patrimônio líquido nem capital investido.
 * - Retorno operacional sobre o capital = resultado operacional projetado ÷ capital.
 *   Não é ROIC contábil, ROE nem ROA.
 * - Giro do capital = faturamento ÷ capital (não é giro de estoque).
 * - Dado ausente nunca vira zero: o indicador fica indisponível e diz o que falta.
 */
import { Decimal, lerDecimal } from "./decimal";
import { type Dado, type StatusDado, piorStatus } from "./qualidade";

export const VERSAO_RENTABILIDADE = "1.0.0";

export const ATIVOS_OPERACIONAIS = [
  { chave: "estoque", rotulo: "Estoque médio avaliado ao custo" },
  { chave: "contasReceber", rotulo: "Contas a receber operacionais" },
  { chave: "disponibilidades", rotulo: "Disponibilidades necessárias à operação" },
  { chave: "equipamentos", rotulo: "Equipamentos" },
  { chave: "instalacoes", rotulo: "Instalações" },
  { chave: "veiculos", rotulo: "Veículos atribuídos ao segmento" },
  { chave: "outrosAtivos", rotulo: "Outros ativos operacionais" },
] as const;

export const PASSIVOS_OPERACIONAIS = [
  { chave: "fornecedores", rotulo: "Obrigações com fornecedores" },
  { chave: "outrosPassivos", rotulo: "Outros passivos operacionais" },
] as const;

export type ChaveAtivo = (typeof ATIVOS_OPERACIONAIS)[number]["chave"];
export type ChavePassivo = (typeof PASSIVOS_OPERACIONAIS)[number]["chave"];

export type EntradaCapital =
  | { modo: "consolidado"; capitalInformado: Dado }
  | { modo: "detalhado"; ativos: Record<ChaveAtivo, Dado>; passivos: Record<ChavePassivo, Dado> };

export interface ResultadoCapital {
  totalAtivos: Decimal | null;
  totalPassivos: Decimal | null;
  capitalOperacional: Decimal | null;
  status: StatusDado;
  faltantes: string[];
  erros: string[];
}

function valor(d: Dado, nome: string, faltantes: string[], erros: string[]): Decimal | null {
  if (d.valor === null || d.status === "pendente") {
    faltantes.push(nome);
    return null;
  }
  const l = lerDecimal(d.valor);
  if (!l.ok) {
    erros.push(`${nome}: valor inválido.`);
    return null;
  }
  if (l.valor.lt(0)) {
    erros.push(`${nome}: o valor não pode ser negativo.`);
    return null;
  }
  return l.valor;
}

function somar(lista: ReadonlyArray<{ chave: string; rotulo: string }>, dados: Record<string, Dado>, faltantes: string[], erros: string[]): Decimal | null {
  let total: Decimal | null = new Decimal(0);
  for (const c of lista) {
    const v = valor(dados[c.chave] ?? { valor: null, status: "pendente" }, c.rotulo, faltantes, erros);
    total = v === null || total === null ? null : total.plus(v);
  }
  return total;
}

/** Capital operacional líquido de uma posição (início, fim ou referência). */
export function calcularCapitalOperacional(e: EntradaCapital): ResultadoCapital {
  const faltantes: string[] = [];
  const erros: string[] = [];
  if (e.modo === "consolidado") {
    const v = valor(e.capitalInformado, "Capital operacional informado", faltantes, erros);
    if (v !== null && v.isZero()) erros.push("Capital operacional informado igual a zero: o retorno sobre o capital não é definido.");
    return { totalAtivos: null, totalPassivos: null, capitalOperacional: erros.length ? null : v, status: e.capitalInformado.status, faltantes, erros };
  }
  const ativos = somar(ATIVOS_OPERACIONAIS, e.ativos, faltantes, erros);
  const passivos = somar(PASSIVOS_OPERACIONAIS, e.passivos, faltantes, erros);
  let capital = ativos !== null && passivos !== null ? ativos.minus(passivos) : null;
  if (capital !== null && capital.lte(0)) {
    erros.push(
      capital.isZero()
        ? "Ativos e passivos operacionais se anulam: o capital operacional líquido é zero e o retorno sobre o capital não é definido."
        : "Os passivos operacionais superam os ativos: o capital operacional líquido é negativo e o retorno sobre o capital não deve ser interpretado.",
    );
  }
  if (erros.length) capital = capital !== null && capital.lte(0) ? capital : null;
  const status = piorStatus([...Object.values(e.ativos), ...Object.values(e.passivos)].map((d) => d.status));
  return { totalAtivos: ativos, totalPassivos: passivos, capitalOperacional: capital, status, faltantes, erros };
}

export type TipoCapitalBase = "medio" | "referencia";

export interface CapitalBase {
  valor: Decimal | null;
  tipo: TipoCapitalBase | null;
  descricao: string;
  status: StatusDado;
  faltantes: string[];
  erros: string[];
}

/**
 * Base do retorno. Com início e fim do mesmo período: capital médio = (inicial + final) ÷ 2.
 * Com uma só posição: posição de referência (não é capital médio efetivo).
 */
export function capitalBase(inicial: ResultadoCapital | null, final: ResultadoCapital | null): CapitalBase {
  const validos = (c: ResultadoCapital | null) => c !== null && c.capitalOperacional !== null && c.capitalOperacional.gt(0) && c.erros.length === 0;
  if (inicial && final) {
    const faltantes = [...inicial.faltantes, ...final.faltantes];
    const erros = [...inicial.erros, ...final.erros];
    const status = piorStatus([inicial.status, final.status]);
    if (validos(inicial) && validos(final)) {
      return {
        valor: inicial.capitalOperacional!.plus(final.capitalOperacional!).div(2),
        tipo: "medio",
        descricao: "Capital médio do período = (capital inicial + capital final) ÷ 2.",
        status,
        faltantes,
        erros,
      };
    }
    return { valor: null, tipo: null, descricao: "Capital médio indisponível: confira as posições inicial e final.", status, faltantes, erros };
  }
  const unico = inicial ?? final;
  if (!unico) {
    return { valor: null, tipo: null, descricao: "Nenhum capital operacional informado para o período.", status: "pendente", faltantes: ["Capital operacional do período"], erros: [] };
  }
  return {
    valor: validos(unico) ? unico.capitalOperacional : null,
    tipo: validos(unico) ? "referencia" : null,
    descricao: "Posição de referência informada (uma só data): não é capital médio efetivo do período.",
    status: unico.status,
    faltantes: unico.faltantes,
    erros: unico.erros,
  };
}

export interface EntradaRentabilidade {
  faturamento: Decimal | null;
  margemContribuicao: Decimal | null;
  resultadoOperacional: Decimal | null;
  capital: CapitalBase;
}

export interface ResultadoRentabilidade {
  versao: string;
  margemOperacional: Decimal | null;
  giroCapital: Decimal | null;
  retornoOperacional: Decimal | null;
  /** Retorno mensal × 12: só com a premissa explícita de 12 meses iguais e capital constante. */
  retornoAnualSimples: Decimal | null;
  /** Conferência: margem operacional × giro = retorno (diferença deve ser zero). */
  decomposicaoConfere: boolean | null;
  premissas: string[];
  motivo: string | null;
}

export const PREMISSA_ANUAL_SIMPLES =
  "Retorno anual simples = retorno mensal × 12. Supõe 12 resultados mensais iguais ao projetado e capital constante; não usa juros compostos e não é previsão.";

/** Retorno operacional sobre o capital informado e sua decomposição em margem × giro. */
export function calcularRentabilidade(e: EntradaRentabilidade): ResultadoRentabilidade {
  const premissas = [
    "Retorno operacional sobre o capital = resultado operacional projetado ÷ capital operacional informado. Não é ROIC contábil, ROE nem ROA.",
    "Resultado operacional não é lucro líquido nem geração de caixa.",
    "Giro do capital = faturamento ÷ capital operacional (não é giro de estoque).",
    e.capital.descricao,
  ];
  const fat = e.faturamento;
  const ro = e.resultadoOperacional;
  const cap = e.capital.valor;
  const mo = fat !== null && ro !== null && fat.gt(0) ? ro.div(fat) : null;
  let motivo: string | null = null;
  if (cap === null) motivo = e.capital.erros[0] ?? (e.capital.faltantes.length ? `Falta: ${e.capital.faltantes.join("; ")}.` : e.capital.descricao);
  else if (fat === null || ro === null) motivo = "A DRE projetada do período está incompleta.";
  const giro = cap !== null && fat !== null && fat.gt(0) ? fat.div(cap) : null;
  const retorno = cap !== null && ro !== null ? ro.div(cap) : null;
  const confere = mo !== null && giro !== null && retorno !== null ? mo.times(giro).minus(retorno).abs().lt("1e-20") : null;
  const anual = retorno !== null ? retorno.times(12) : null;
  if (anual !== null) premissas.push(PREMISSA_ANUAL_SIMPLES);
  return { versao: VERSAO_RENTABILIDADE, margemOperacional: mo, giroCapital: giro, retornoOperacional: retorno, retornoAnualSimples: anual, decomposicaoConfere: confere, premissas, motivo };
}
