import { dec, type Decimal, type ValorDecimal } from "./decimal";

/** Status de qualidade de um dado (RN-Q01). */
export type StatusDado = "confirmada" | "estimada" | "ficticia" | "pendente";

/** Do pior para o melhor (RN-Q03): pendente < fictícia < estimada < confirmada. */
const ORDEM: readonly StatusDado[] = ["pendente", "ficticia", "estimada", "confirmada"];

export function piorStatus(statuses: readonly StatusDado[]): StatusDado {
  if (statuses.length === 0) return "pendente";
  return statuses.reduce((pior, s) => (ORDEM.indexOf(s) < ORDEM.indexOf(pior) ? s : pior));
}

/**
 * Um dado financeiro com status. `valor: null` significa "não informado":
 * nunca é tratado como zero (RN-Q02).
 */
export interface Dado {
  valor: ValorDecimal | null;
  status: StatusDado;
  /** Explica por que o dado está ausente, quando houver motivo. */
  motivo?: string;
}

export function dadoPendente(motivo?: string): Dado {
  return { valor: null, status: "pendente", motivo };
}

export function valorDe(dado: Dado | undefined): Decimal | null {
  if (!dado || dado.valor === null || dado.status === "pendente") return null;
  return dec(dado.valor);
}

/**
 * Soma componentes (por exemplo, os tributos sobre a venda). Se algum
 * componente estiver pendente, a soma inteira fica pendente: somar só os
 * conhecidos esconderia o que falta.
 */
export function somarComponentes(componentes: readonly Dado[], rotulo: string): Dado {
  if (componentes.length === 0) return dadoPendente(`Nenhum componente de ${rotulo} cadastrado`);
  const pendentes = componentes.filter((c) => valorDe(c) === null);
  if (pendentes.length > 0) {
    return dadoPendente(`${pendentes.length} componente(s) de ${rotulo} sem valor`);
  }
  const total = componentes.reduce((soma, c) => soma.plus(valorDe(c)!), dec(0));
  return { valor: total, status: piorStatus(componentes.map((c) => c.status)) };
}
