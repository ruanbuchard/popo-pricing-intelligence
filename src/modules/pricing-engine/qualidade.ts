import { type Decimal, lerDecimal } from "./decimal";
import type { ErroCalculo } from "./erros";

/** Status de qualidade de um dado (RN-Q01). */
export type StatusDado = "confirmada" | "estimada" | "ficticia" | "pendente";

/** Do pior para o melhor (RN-Q03): pendente < fictícia < estimada < confirmada. */
const ORDEM: readonly StatusDado[] = ["pendente", "ficticia", "estimada", "confirmada"];

export function piorStatus(statuses: readonly StatusDado[]): StatusDado {
  if (statuses.length === 0) return "pendente";
  return statuses.reduce((pior, s) => (ORDEM.indexOf(s) < ORDEM.indexOf(pior) ? s : pior));
}

/**
 * Um dado financeiro com status. `valor` é texto decimal ("0.10" = 10%).
 * `valor: null` significa "não informado": nunca é tratado como zero (RN-Q02).
 */
export interface Dado {
  valor: string | null;
  status: StatusDado;
  /** Explica por que o dado está ausente, quando houver motivo. */
  motivo?: string;
}

export function dadoPendente(motivo?: string): Dado {
  return { valor: null, status: "pendente", motivo };
}

export type LeituraDado =
  | { tipo: "valor"; valor: Decimal }
  | { tipo: "ausente" }
  | { tipo: "invalido"; motivo: string };

/** Lê um Dado: ausente (pendente ou vazio), inválido ou valor. */
export function lerDado(dado: Dado | undefined): LeituraDado {
  if (!dado || dado.valor === null || dado.status === "pendente") return { tipo: "ausente" };
  const r = lerDecimal(dado.valor);
  return r.ok ? { tipo: "valor", valor: r.valor } : { tipo: "invalido", motivo: r.motivo };
}

/**
 * AUD-05: separa a validade matemática da confiabilidade para a empresa.
 * - "liberado": todos os dados usados estão confirmados; pode ser preço da empresa.
 * - "somente_simulacao": a conta é válida, mas usa dado estimado ou fictício.
 * - "bloqueado": falta dado ou a conta é inválida.
 */
export type UsoEmpresarial = "liberado" | "somente_simulacao" | "bloqueado";

export function usoEmpresarial(statusUsados: readonly StatusDado[], completoEValido: boolean): UsoEmpresarial {
  if (!completoEValido) return "bloqueado";
  return statusUsados.every((s) => s === "confirmada") ? "liberado" : "somente_simulacao";
}

export const ROTULOS_USO: Record<UsoEmpresarial, string> = {
  liberado: "Preço definitivo: calculado só com dados confirmados.",
  somente_simulacao:
    "Preço provisório: usa dados estimados ou fictícios. Serve para simulação, não como preço da empresa.",
  bloqueado: "Preço indicativo: dados insuficientes ou inválidos.",
};

export type Situacao = "definitivo" | "provisorio" | "indicativo";

const SITUACAO: Record<UsoEmpresarial, Situacao> = {
  liberado: "definitivo",
  somente_simulacao: "provisorio",
  bloqueado: "indicativo",
};

/**
 * REV-02: qualidade de um resultado (ou de um indicador), no mesmo formato em
 * todos os módulos do motor. Três perguntas separadas:
 * - `validadeMatematica`: houve erro de conta ou de valor? ("invalida" se sim)
 * - `status`: qual o pior status de qualidade entre os dados usados?
 *   Dado ausente conta como "pendente" (RN-Q03).
 * - `usoEmpresarial`: o número pode ser usado como preço da empresa?
 * `calculado` diz se o número existe (sem erro e sem dado faltando).
 */
export interface Qualidade {
  calculado: boolean;
  status: StatusDado;
  validadeMatematica: "valida" | "invalida";
  usoEmpresarial: UsoEmpresarial;
  situacao: Situacao;
  rotulo: string;
  faltantes: string[];
}

export function avaliarQualidade(
  statusUsados: readonly StatusDado[],
  faltantes: readonly string[],
  invalido: boolean,
): Qualidade {
  const calculado = !invalido && faltantes.length === 0;
  const uso = usoEmpresarial(statusUsados, calculado);
  return {
    calculado,
    status: piorStatus(statusUsados),
    validadeMatematica: invalido ? "invalida" : "valida",
    usoEmpresarial: uso,
    situacao: SITUACAO[uso],
    rotulo: ROTULOS_USO[uso],
    faltantes: [...faltantes],
  };
}

/**
 * Leitura padronizada de um campo financeiro (REV-02): devolve o valor, o
 * status que entra no pior status (ausente = "pendente") e se é faltante ou
 * inválido. Os módulos usam esta função para não divergir entre si.
 */
export interface Campo {
  nome: string;
  valor: Decimal | null;
  status: StatusDado;
  faltante: string | null;
  invalido: boolean;
}

export function lerCampo(nome: string, dado: Dado | undefined, erros: ErroCalculo[]): Campo {
  const l = lerDado(dado);
  if (l.tipo === "ausente") {
    return {
      nome,
      valor: null,
      status: "pendente",
      faltante: dado?.motivo ? `${nome} (${dado.motivo})` : nome,
      invalido: false,
    };
  }
  if (l.tipo === "invalido") {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    return { nome, valor: null, status: dado!.status, faltante: null, invalido: true };
  }
  return { nome, valor: l.valor, status: dado!.status, faltante: null, invalido: false };
}

/** Qualidade de um indicador a partir dos campos de que ele depende. */
export function qualidadeDosCampos(campos: readonly Campo[], erroExtra = false): Qualidade {
  return avaliarQualidade(
    campos.map((c) => c.status),
    campos.flatMap((c) => (c.faltante ? [c.faltante] : [])),
    erroExtra || campos.some((c) => c.invalido),
  );
}

/**
 * Soma componentes (por exemplo, os tributos sobre a venda). Se algum
 * componente estiver pendente, a soma inteira fica pendente: somar só os
 * conhecidos esconderia o que falta. Componente inválido também invalida a soma.
 */
export function somarComponentes(componentes: readonly Dado[], rotulo: string): Dado {
  if (componentes.length === 0) return dadoPendente(`Nenhum componente de ${rotulo} cadastrado`);
  let total: Decimal | null = null;
  let pendentes = 0;
  for (const c of componentes) {
    const l = lerDado(c);
    if (l.tipo === "invalido") return dadoPendente(`Componente de ${rotulo} inválido: ${l.motivo}`);
    if (l.tipo === "ausente") {
      pendentes += 1;
      continue;
    }
    if (l.valor.lt(0)) return dadoPendente(`Componente de ${rotulo} negativo`);
    total = total === null ? l.valor : total.plus(l.valor);
  }
  if (pendentes > 0 || total === null) {
    return dadoPendente(`${pendentes} componente(s) de ${rotulo} sem valor`);
  }
  return { valor: total.toString(), status: piorStatus(componentes.map((c) => c.status)) };
}

/**
 * Base de custo selecionável (metodologia): custo de aquisição ou de reposição.
 * Nunca usa uma no lugar da outra em silêncio.
 */
export type BaseCusto = "aquisicao" | "reposicao";

export function selecionarBaseCusto(
  base: BaseCusto,
  custos: { aquisicao?: Dado; reposicao?: Dado },
): Dado {
  const escolhido = custos[base];
  if (!escolhido) {
    return dadoPendente(base === "aquisicao" ? "Custo de aquisição não informado" : "Custo de reposição não informado");
  }
  return escolhido;
}
