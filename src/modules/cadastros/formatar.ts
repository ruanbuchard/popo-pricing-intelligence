import { Decimal, formatarMoeda } from "@/modules/pricing-engine";

function separadores(fixo: string): string {
  const [inteiro, fracao] = fixo.split(".");
  const milhar = inteiro!.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fracao ? `${milhar},${fracao}` : milhar;
}

/** Moeda com 2 casas; mostra até `casas` quando o valor tiver mais precisão. */
export function moedaBR(texto: string, casas = 2): string {
  const d = new Decimal(texto);
  if (d.decimalPlaces() <= 2) return formatarMoeda(texto);
  return `R$ ${separadores(d.toFixed(Math.min(d.decimalPlaces(), casas)))}`;
}

/** Fração para percentual com 2 a 4 casas ("0.012" → "1,20%"). */
export function percentualBR(texto: string): string {
  const p = new Decimal(texto).times(100);
  const casas = Math.min(Math.max(p.decimalPlaces(), 2), 4);
  return `${separadores(p.toFixed(casas))}%`;
}

export function decimalBR(texto: string, casas = 1): string {
  return separadores(new Decimal(texto).toFixed(casas));
}

/** Converte valor do banco para o texto do formulário (padrão brasileiro). */
export function paraEntradaBR(texto: string, percentual: boolean): string {
  const d = percentual ? new Decimal(texto).times(100) : new Decimal(texto);
  return d.toFixed().replace(".", ",");
}

export function dataBR(iso: string | null | undefined): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function dataHoraBR(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

export type SituacaoVigencia = "vigente" | "encerrada" | "futura";

export function situacaoVigencia(inicio: string, fim: string | null, hoje: string): SituacaoVigencia {
  if (inicio > hoje) return "futura";
  if (fim !== null && fim < hoje) return "encerrada";
  return "vigente";
}

/** Data de hoje em São Paulo, no formato AAAA-MM-DD. */
export function hojeSP(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}
