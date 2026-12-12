/**
 * Vigências por intervalo de datas (ADR 0004). Datas no formato AAAA-MM-DD,
 * inclusivas nas duas pontas. `vigenteAte: null` significa sem data de fim.
 */
export interface Vigencia {
  vigenteDe: string;
  vigenteAte: string | null;
}

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** AUD-04: recusa datas inexistentes, como 2026-02-30, que o JavaScript aceitaria em silêncio. */
export function dataValida(data: string): boolean {
  const m = DATA.exec(data);
  if (!m) return false;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function validarData(data: string, campo: string): void {
  if (!dataValida(data)) throw new RangeError(`${campo} inválida: "${data}". Use uma data real no formato AAAA-MM-DD.`);
}

function validarVigencia(v: Vigencia): void {
  validarData(v.vigenteDe, "Data de início");
  if (v.vigenteAte !== null) {
    validarData(v.vigenteAte, "Data de fim");
    if (v.vigenteAte < v.vigenteDe) throw new RangeError("A data de fim vem antes da data de início.");
  }
}

function contem(v: Vigencia, data: string): boolean {
  return v.vigenteDe <= data && (v.vigenteAte === null || data <= v.vigenteAte);
}

/** Retorna o item vigente na data, ou null se nenhum vale nela. */
export function selecionarVigente<T extends Vigencia>(itens: readonly T[], data: string): T | null {
  validarData(data, "Data de referência");
  itens.forEach(validarVigencia);
  const vigentes = itens.filter((i) => contem(i, data));
  if (vigentes.length > 1) {
    throw new Error(`Mais de uma vigência válida em ${data}. Corrija o cadastro.`);
  }
  return vigentes[0] ?? null;
}

/** Duas vigências se sobrepõem se existe algum dia comum às duas. */
export function seSobrepoem(a: Vigencia, b: Vigencia): boolean {
  const fimA = a.vigenteAte ?? "9999-12-31";
  const fimB = b.vigenteAte ?? "9999-12-31";
  return a.vigenteDe <= fimB && b.vigenteDe <= fimA;
}

/**
 * Valida uma nova vigência contra as existentes do mesmo parâmetro (RN-T04).
 * Retorna a lista de problemas; vazia quando pode ser cadastrada.
 */
export function verificarNovaVigencia(existentes: readonly Vigencia[], nova: Vigencia): string[] {
  validarVigencia(nova);
  return existentes
    .filter((e) => seSobrepoem(e, nova))
    .map((e) => `Sobrepõe a vigência de ${e.vigenteDe} até ${e.vigenteAte ?? "sem data de fim"}.`);
}
