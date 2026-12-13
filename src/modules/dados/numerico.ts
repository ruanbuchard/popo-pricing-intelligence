/**
 * REV-04: fronteira entre o PostgreSQL e o motor financeiro.
 *
 * Fluxo obrigatório:
 *   numeric (PostgreSQL) → texto decimal (cast `::text` na própria consulta)
 *   → validação → Dado → Decimal.js (dentro do motor).
 *
 * O cliente Supabase devolve `numeric` como número de JavaScript quando a coluna
 * vem sem cast, e o JSON já perderia precisão antes de qualquer conversão.
 * Por isso toda coluna financeira é pedida como `coluna::text`. A consulta
 * continua passando pelo PostgREST com a sessão do usuário, então o RLS vale.
 * Um `number` que chegue aqui é recusado: nunca é convertido em texto.
 */
import { type Dado, type StatusDado, dadoPendente, lerDecimal } from "@/modules/pricing-engine";

const STATUS: readonly StatusDado[] = ["confirmada", "estimada", "ficticia", "pendente"];

/** Monta o `select` do PostgREST pedindo cada coluna numérica como texto. */
export function selecionarComTexto(numericas: readonly string[], outras: readonly string[] = []): string {
  for (const c of [...numericas, ...outras]) {
    if (!/^[a-z_][a-z0-9_]*$/.test(c)) throw new Error(`Nome de coluna inválido: ${c}`);
  }
  return [...outras, ...numericas.map((c) => `${c}:${c}::text`)].join(",");
}

export type ConversaoDado = { ok: true; dado: Dado } | { ok: false; motivo: string };

export function lerStatus(valor: unknown): StatusDado | null {
  return typeof valor === "string" && (STATUS as readonly string[]).includes(valor) ? (valor as StatusDado) : null;
}

/**
 * Converte o valor de uma coluna numérica e o status de qualidade da linha em `Dado`.
 * - Recusa `number` (sinal de que o cast `::text` foi esquecido).
 * - Valor ausente vira dado pendente, nunca zero (RN-Q02).
 * - Valor presente com status "pendente", ou ausente com outro status, é inconsistente.
 */
export function paraDado(valor: unknown, status: unknown, campo: string): ConversaoDado {
  const s = lerStatus(status);
  if (s === null) return { ok: false, motivo: `${campo}: status de qualidade inválido` };
  if (typeof valor === "number") {
    return { ok: false, motivo: `${campo}: veio como número do JavaScript; a consulta precisa pedir ::text` };
  }
  if (valor === null || valor === undefined) {
    if (s !== "pendente") return { ok: false, motivo: `${campo}: sem valor, mas com status "${s}"` };
    return { ok: true, dado: dadoPendente(`${campo} pendente no cadastro`) };
  }
  if (s === "pendente") return { ok: false, motivo: `${campo}: tem valor, mas está marcado como pendente` };
  const l = lerDecimal(valor);
  if (!l.ok) return { ok: false, motivo: `${campo}: ${l.motivo}` };
  return { ok: true, dado: { valor: valor as string, status: s } };
}

/** Igual a `paraDado`, mas transforma inconsistências em dado pendente com o motivo. */
export function paraDadoSeguro(valor: unknown, status: unknown, campo: string): Dado {
  const r = paraDado(valor, status, campo);
  return r.ok ? r.dado : dadoPendente(r.motivo);
}
