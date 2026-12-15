import { formatarMarkup, formatarMoeda, formatarMultiplicador, formatarPercentual } from "@/modules/pricing-engine";

/** Exibição apenas: arredonda meio para cima; ausente aparece como travessão, nunca como zero. */
export const AUSENTE = "—";
export const moeda = (v: string | null | undefined) => (v === null || v === undefined ? AUSENTE : formatarMoeda(v));
export const percentual = (v: string | null | undefined) => (v === null || v === undefined ? AUSENTE : formatarPercentual(v));
export const markup = (v: string | null | undefined) => (v === null || v === undefined ? AUSENTE : formatarMarkup(v));
export const multiplicador = (v: string | null | undefined) => (v === null || v === undefined ? AUSENTE : formatarMultiplicador(v));
/** Giro do capital com 3 casas (ex.: 0,625×), para não esconder a terceira casa. */
export const giro = (v: string | null | undefined) => (v === null || v === undefined ? AUSENTE : formatarMultiplicador(v, 3));
export const dataBR = (iso: string) => iso.split("-").reverse().join("/");
export const ROTULO_BASE = { aquisicao: "Custo de aquisição", reposicao: "Custo de reposição" } as const;
