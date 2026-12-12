/**
 * Vigências por intervalo de datas (ADR 0004). Datas no formato AAAA-MM-DD,
 * inclusivas nas duas pontas. `vigenteAte: null` significa sem data de fim.
 */
export interface Vigencia {
  vigenteDe: string;
  vigenteAte: string | null;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

function validarData(data: string, campo: string): void {
  if (!DATA.test(data) || Number.isNaN(Date.parse(`${data}T00:00:00Z`))) {
    throw new Error(`${campo} inválida: "${data}". Use AAAA-MM-DD.`);
  }
}

function validarVigencia(v: Vigencia): void {
  validarData(v.vigenteDe, "Data de início");
  if (v.vigenteAte !== null) {
    validarData(v.vigenteAte, "Data de fim");
    if (v.vigenteAte < v.vigenteDe) throw new Error("A data de fim vem antes da data de início.");
  }
}

function contem(v: Vigencia, data: string): boolean {
  return v.vigenteDe <= data && (v.vigenteAte === null || data <= v.vigenteAte);
}

/** Retorna o item vigente na data, ou null se nenhum vale nela. */
export function selecionarVigente<T extends Vigencia>(itens: readonly T[], data: string): T | null {
  validarData(data, "Data de referência");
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
    .map(
      (e) =>
        `Sobrepõe a vigência de ${e.vigenteDe} até ${e.vigenteAte ?? "sem data de fim"}.`,
    );
}
