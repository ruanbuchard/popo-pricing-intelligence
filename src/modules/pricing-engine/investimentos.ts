/**
 * Fase 11: ROI, Payback, VPL e TIR de investimentos específicos (código puro).
 *
 * Convenções (documentadas em FINANCIAL_METHODOLOGY.md):
 * - Período 0: investimento inicial (+ capital de giro adicional, se houver), saída de caixa.
 * - Períodos 1..n: fluxo de caixa incremental = benefício econômico − custos incrementais,
 *   recebido no FIM de cada período. O resultado operacional da DRE não é usado como fluxo.
 * - Valor residual entra como entrada de caixa no último período.
 * - O investimento inicial aparece uma única vez (no período 0); nunca é descontado de novo.
 * - Taxa mínima de atratividade (TMA) só é usada se informada; nunca é presumida.
 */
import { Decimal, lerDecimal } from "./decimal";
import { type StatusDado, piorStatus } from "./qualidade";

export const VERSAO_INVESTIMENTOS = "1.0.0";

export type Periodicidade = "mensal" | "anual";

export interface PeriodoFluxo {
  /** Benefício econômico incremental do período (texto decimal ≥ 0). */
  beneficio: string;
  /** Custos incrementais do período (texto decimal ≥ 0). */
  custo: string;
}

export interface EntradaInvestimento {
  investimentoInicial: string | null;
  /** Capital de giro adicional desembolsado no período 0 (texto decimal ≥ 0). */
  capitalGiroAdicional?: string | null;
  periodicidade: Periodicidade;
  /** Fluxos dos períodos 1..n (n = horizonte). */
  periodos: PeriodoFluxo[];
  valorResidual?: string | null;
  /** TMA como fração ("0.10" = 10%); null = não informada. */
  tma: string | null;
  tmaPeriodicidade: Periodicidade;
  status?: StatusDado[];
}

export interface ResultadoPayback {
  /** Primeiro período em que o fluxo acumulado recupera o investimento (fluxos no fim do período). */
  periodo: number | null;
  /** Interpolado dentro do período: só com a hipótese de geração uniforme. */
  interpolado: Decimal | null;
  mensagem: string | null;
}

export interface ResultadoTIR {
  valor: Decimal | null;
  situacao: "unica" | "sem_mudanca_de_sinal" | "multiplas_possiveis" | "nao_convergiu" | "indisponivel";
  /** Raízes encontradas quando há mais de uma mudança de sinal (não são apresentadas como resultado único). */
  candidatas: Decimal[];
  /** TIR convertida para a periodicidade anual, quando os fluxos são mensais. */
  anualEquivalente: Decimal | null;
  mensagem: string;
  iteracoes: number;
}

export interface ResultadoInvestimento {
  versao: string;
  periodicidade: Periodicidade;
  horizonte: number;
  /** Fluxo de cada período, de 0 a n (período 0 negativo = desembolso). */
  fluxos: Decimal[];
  acumulado: Decimal[];
  investimentoTotal: Decimal | null;
  beneficioLiquidoAcumulado: Decimal | null;
  ganhoLiquido: Decimal | null;
  roi: Decimal | null;
  paybackSimples: ResultadoPayback;
  paybackDescontado: ResultadoPayback | null;
  taxaPeriodo: Decimal | null;
  taxaConvertida: string | null;
  vpl: Decimal | null;
  tir: ResultadoTIR;
  status: StatusDado;
  erros: string[];
  avisos: string[];
  premissas: string[];
}

export const MSG_NAO_RECUPERADO = "Investimento não recuperado no período projetado.";
const ZERO = new Decimal(0);
const UM = new Decimal(1);

/** Taxa efetiva equivalente: anual → mensal = (1 + a)^(1/12) − 1; mensal → anual = (1 + m)^12 − 1. */
export function converterTaxa(taxa: Decimal, de: Periodicidade, para: Periodicidade): Decimal {
  if (de === para) return taxa;
  return de === "anual" ? UM.plus(taxa).pow(new Decimal(1).div(12)).minus(1) : UM.plus(taxa).pow(12).minus(1);
}

function ler(v: string | null | undefined, nome: string, erros: string[], opcional = false): Decimal | null {
  if (v === null || v === undefined || v === "") {
    if (!opcional) erros.push(`${nome}: não informado.`);
    return opcional ? ZERO : null;
  }
  const l = lerDecimal(v);
  if (!l.ok) {
    erros.push(`${nome}: valor inválido.`);
    return null;
  }
  return l.valor;
}

/** Valor presente líquido dos fluxos (período 0 incluso) a uma taxa por período. */
export function valorPresenteLiquido(fluxos: readonly Decimal[], taxa: Decimal): Decimal {
  const base = UM.plus(taxa);
  return fluxos.reduce((acc, f, t) => acc.plus(f.div(base.pow(t))), ZERO);
}

function payback(fluxos: readonly Decimal[], nome: string): ResultadoPayback {
  const investimento = fluxos[0]!.neg();
  let acumulado = ZERO;
  for (let t = 1; t < fluxos.length; t++) {
    const anterior = acumulado;
    acumulado = acumulado.plus(fluxos[t]!);
    if (acumulado.gte(investimento)) {
      const f = fluxos[t]!;
      const interpolado = f.gt(0) ? new Decimal(t - 1).plus(investimento.minus(anterior).div(f)) : null;
      return { periodo: t, interpolado, mensagem: null };
    }
  }
  return { periodo: null, interpolado: null, mensagem: nome === "simples" ? MSG_NAO_RECUPERADO : `${MSG_NAO_RECUPERADO} (com fluxos descontados pela TMA)` };
}

function mudancasDeSinal(fluxos: readonly Decimal[]): number {
  let n = 0;
  let anterior = 0;
  for (const f of fluxos) {
    const s = f.isZero() ? 0 : f.isPositive() ? 1 : -1;
    if (s !== 0) {
      if (anterior !== 0 && s !== anterior) n++;
      anterior = s;
    }
  }
  return n;
}

export const TOLERANCIA_TIR = new Decimal("1e-12");
export const MAX_ITERACOES_TIR = 300;

/** Bisseção em [a, b] com VPL(a) e VPL(b) de sinais opostos. */
function bissecao(fluxos: readonly Decimal[], a0: Decimal, b0: Decimal): { raiz: Decimal | null; iteracoes: number } {
  let a = a0;
  let b = b0;
  let fa = valorPresenteLiquido(fluxos, a);
  for (let i = 1; i <= MAX_ITERACOES_TIR; i++) {
    const m = a.plus(b).div(2);
    const fm = valorPresenteLiquido(fluxos, m);
    if (fm.isZero() || b.minus(a).div(2).lt(TOLERANCIA_TIR)) return { raiz: m, iteracoes: i };
    if (fm.isPositive() === fa.isPositive()) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return { raiz: null, iteracoes: MAX_ITERACOES_TIR };
}

/**
 * TIR por bisseção (método robusto: sempre converge quando há troca de sinal no intervalo).
 *
 * Limitações (F11-R01): a busca só cobre −99% a 10.000% por período; a grade tem 24 pontos, e
 * duas raízes dentro do mesmo intervalo da grade se anulam e não são vistas; raízes fora do
 * intervalo não são vistas. Por isso o método NÃO garante encontrar todas as raízes. Quando os
 * fluxos mudam de sinal mais de uma vez (não convencionais), nenhuma TIR é apresentada como
 * resultado e a interpretação deve se apoiar no VPL.
 * Com uma única mudança de sinal nos fluxos (projeto convencional), a TIR acima de −100% é única
 * (regra de sinais de Descartes). Com mais de uma, podem existir várias: elas são listadas como
 * candidatas e nenhuma é apresentada como resultado inequívoco.
 */
export function taxaInternaRetorno(fluxos: readonly Decimal[], periodicidade: Periodicidade): ResultadoTIR {
  const vazio = (situacao: ResultadoTIR["situacao"], mensagem: string, candidatas: Decimal[] = [], iteracoes = 0): ResultadoTIR => ({
    valor: null, situacao, candidatas, anualEquivalente: null, mensagem, iteracoes,
  });
  const sinais = mudancasDeSinal(fluxos);
  if (sinais === 0) return vazio("sem_mudanca_de_sinal", "Os fluxos não mudam de sinal: não existe taxa que zere o VPL.");

  // Varredura em uma grade de taxas por período (de −99% a 10.000%) para localizar trocas de sinal.
  const grade: Decimal[] = [];
  for (const x of ["-0.99", "-0.9", "-0.75", "-0.5", "-0.25", "-0.1", "0", "0.01", "0.02", "0.05", "0.1", "0.2", "0.35", "0.5", "0.75", "1", "1.5", "2", "3", "5", "10", "20", "50", "100"]) grade.push(new Decimal(x));
  const candidatas: Decimal[] = [];
  let iteracoes = 0;
  for (let i = 0; i < grade.length - 1; i++) {
    const a = grade[i]!;
    const b = grade[i + 1]!;
    const fa = valorPresenteLiquido(fluxos, a);
    const fb = valorPresenteLiquido(fluxos, b);
    if (fa.isZero()) { candidatas.push(a); continue; }
    if (fa.isPositive() !== fb.isPositive() && !fb.isZero()) {
      const r = bissecao(fluxos, a, b);
      iteracoes += r.iteracoes;
      if (r.raiz === null) return vazio("nao_convergiu", `A TIR não convergiu em ${MAX_ITERACOES_TIR} iterações.`, candidatas, iteracoes);
      candidatas.push(r.raiz);
    }
  }
  const ultimo = grade.at(-1)!;
  if (valorPresenteLiquido(fluxos, ultimo).isZero()) candidatas.push(ultimo);

  if (sinais > 1) {
    return vazio(
      "multiplas_possiveis",
      candidatas.length > 1
        ? "Os fluxos mudam de sinal mais de uma vez e há mais de uma taxa que zera o VPL: nenhuma TIR única pode ser apresentada. Use o VPL."
        : "Os fluxos mudam de sinal mais de uma vez: pode haver mais de uma TIR, e o sistema não consegue garantir qual é a correta. Use o VPL.",
      candidatas,
      iteracoes,
    );
  }
  if (candidatas.length !== 1) return vazio("nao_convergiu", "Não foi encontrada uma única taxa que zere o VPL no intervalo pesquisado (−99% a 10.000% por período). Use o VPL.", candidatas, iteracoes);
  const valor = candidatas[0]!;
  return {
    valor,
    situacao: "unica",
    candidatas,
    anualEquivalente: periodicidade === "mensal" ? converterTaxa(valor, "mensal", "anual") : null,
    mensagem: `TIR ${periodicidade} calculada por bisseção (tolerância ${TOLERANCIA_TIR.toString()}), na periodicidade dos fluxos.`,
    iteracoes,
  };
}

/** Indicadores de um investimento. Nada é gravado. */
export function analisarInvestimento(e: EntradaInvestimento): ResultadoInvestimento {
  const erros: string[] = [];
  const avisos: string[] = [];
  const premissas = [
    "Fluxos de caixa incrementais (benefício − custos incrementais) recebidos no fim de cada período; o investimento ocorre no período 0.",
    "O resultado operacional da DRE não é usado como fluxo de caixa do investimento.",
    "Projeções não são resultados realizados nem garantia de retorno.",
  ];
  const horizonte = e.periodos.length;
  if (horizonte < 1) erros.push("Informe pelo menos um período de fluxo.");
  const inv = ler(e.investimentoInicial, "Investimento inicial", erros);
  if (inv !== null && inv.lte(0)) erros.push(inv.isZero() ? "Investimento inicial igual a zero: ROI e Payback não são definidos." : "Investimento inicial negativo não é aceito.");
  const giro = ler(e.capitalGiroAdicional, "Capital de giro adicional", erros, true);
  if (giro !== null && giro.lt(0)) erros.push("Capital de giro adicional não pode ser negativo.");
  const residual = ler(e.valorResidual, "Valor residual", erros, true);
  if (residual !== null && residual.lt(0)) erros.push("Valor residual não pode ser negativo.");

  const fluxos: Decimal[] = [];
  let beneficioLiquido: Decimal | null = ZERO;
  e.periodos.forEach((p, i) => {
    const b = ler(p.beneficio, `Benefício do período ${i + 1}`, erros);
    const c = ler(p.custo, `Custos do período ${i + 1}`, erros);
    if ((b !== null && b.lt(0)) || (c !== null && c.lt(0))) erros.push(`Período ${i + 1}: benefício e custos são informados como valores positivos.`);
    const f = b !== null && c !== null ? b.minus(c) : null;
    fluxos.push(f ?? ZERO);
    beneficioLiquido = f === null || beneficioLiquido === null ? null : beneficioLiquido.plus(f);
  });
  if (giro !== null && giro.gt(0)) premissas.push("Capital de giro adicional somado ao desembolso do período 0.");
  if (residual !== null && residual.gt(0) && fluxos.length) {
    fluxos[fluxos.length - 1] = fluxos[fluxos.length - 1]!.plus(residual);
    premissas.push("Valor residual recebido no fim do último período.");
  }

  const investimentoTotal = inv !== null && giro !== null ? inv.plus(giro) : null;
  const status = piorStatus(e.status?.length ? e.status : ["ficticia"]);
  const indisponivel = erros.length > 0 || investimentoTotal === null || investimentoTotal.lte(0);
  const todos = indisponivel ? [] : [investimentoTotal!.neg(), ...fluxos];
  const acumulado: Decimal[] = [];
  todos.reduce((acc, f) => {
    const s = acc.plus(f);
    acumulado.push(s);
    return s;
  }, ZERO);

  const entradas = indisponivel ? null : fluxos.reduce((a, f) => a.plus(f), ZERO);
  const ganho = entradas !== null ? entradas.minus(investimentoTotal!) : null;
  const roi = ganho !== null ? ganho.div(investimentoTotal!) : null;
  if (fluxos.some((f) => f.isNegative())) avisos.push("Há períodos com fluxo incremental negativo: confira se os custos superam os benefícios nesses períodos.");

  // Taxa por período compatível com a periodicidade dos fluxos.
  let taxa: Decimal | null = null;
  let taxaConvertida: string | null = null;
  if (e.tma === null || e.tma === "") {
    avisos.push("Taxa mínima de atratividade não informada: VPL e Payback descontado não são calculados (a TMA nunca é presumida).");
  } else {
    const l = lerDecimal(e.tma);
    if (!l.ok || l.valor.lte(-1)) erros.push("Taxa mínima de atratividade inválida: precisa ser maior que −100%.");
    else {
      taxa = converterTaxa(l.valor, e.tmaPeriodicidade, e.periodicidade);
      if (e.tmaPeriodicidade !== e.periodicidade) {
        taxaConvertida =
          e.tmaPeriodicidade === "anual"
            ? "TMA anual convertida em taxa mensal equivalente: (1 + taxa anual)^(1/12) − 1."
            : "TMA mensal convertida em taxa anual equivalente: (1 + taxa mensal)^12 − 1.";
        premissas.push(taxaConvertida);
      }
    }
  }

  const vpl = !indisponivel && taxa !== null ? valorPresenteLiquido(todos, taxa) : null;
  const paybackSimples: ResultadoPayback = indisponivel ? { periodo: null, interpolado: null, mensagem: "Indisponível: confira os dados do investimento." } : payback(todos, "simples");
  const paybackDescontado = !indisponivel && taxa !== null ? payback(todos.map((f, t) => f.div(UM.plus(taxa!).pow(t))), "descontado") : null;
  if (paybackSimples.periodo !== null) {
    const depois = acumulado.slice(paybackSimples.periodo + 1);
    if (depois.some((x) => x.isNegative())) avisos.push("Depois de recuperado, o fluxo acumulado volta a ficar negativo: o Payback sozinho não descreve este projeto.");
  }
  const tir = indisponivel
    ? { valor: null, situacao: "indisponivel" as const, candidatas: [], anualEquivalente: null, mensagem: "Indisponível: confira os dados do investimento.", iteracoes: 0 }
    : taxaInternaRetorno(todos, e.periodicidade);

  return {
    versao: VERSAO_INVESTIMENTOS,
    periodicidade: e.periodicidade,
    horizonte,
    fluxos: indisponivel ? fluxos : todos,
    acumulado,
    investimentoTotal,
    beneficioLiquidoAcumulado: indisponivel ? null : entradas,
    ganhoLiquido: ganho,
    roi,
    paybackSimples,
    paybackDescontado,
    taxaPeriodo: taxa,
    taxaConvertida,
    vpl,
    tir,
    status,
    erros,
    avisos,
    premissas,
  };
}

// ---------------------------------------------------------------------------
// Sensibilidade e comparação
// ---------------------------------------------------------------------------

export interface AjustesInvestimento {
  /** Variação do investimento inicial (fração). */
  investimento?: string;
  /** Variação dos benefícios (fração). */
  beneficios?: string;
  /** Variação dos custos incrementais (fração). */
  custos?: string;
  /** Atraso, em períodos inteiros, no início dos benefícios e custos. */
  atraso?: number;
  /** Nova TMA (fração), na mesma periodicidade informada no projeto. */
  tma?: string;
}

function fator(x: string | undefined, nome: string, erros: string[]): Decimal {
  if (x === undefined || x === "") return UM;
  const l = lerDecimal(x);
  if (!l.ok || l.valor.lte(-1)) {
    erros.push(`${nome}: a variação precisa ser maior que −100%.`);
    return UM;
  }
  return UM.plus(l.valor);
}

/** Aplica ajustes sem alterar o projeto cadastrado. O horizonte não muda: atraso empurra fluxos para fora dele. */
export function aplicarAjustesInvestimento(e: EntradaInvestimento, aj: AjustesInvestimento): { entrada: EntradaInvestimento; premissas: string[]; erros: string[] } {
  const erros: string[] = [];
  const fi = fator(aj.investimento, "Investimento inicial", erros);
  const fb = fator(aj.beneficios, "Benefícios", erros);
  const fc = fator(aj.custos, "Custos incrementais", erros);
  const atraso = aj.atraso ?? 0;
  if (!Number.isInteger(atraso) || atraso < 0 || atraso > 60) erros.push("Atraso: use um número inteiro de períodos entre 0 e 60.");
  const escala = (v: string, f: Decimal) => {
    const l = lerDecimal(v);
    return l.ok ? l.valor.times(f).toFixed() : v;
  };
  const deslocados: PeriodoFluxo[] = e.periodos.map((_, i) => {
    const origem = e.periodos[i - (erros.length ? 0 : atraso)];
    return origem ? { beneficio: escala(origem.beneficio, fb), custo: escala(origem.custo, fc) } : { beneficio: "0", custo: "0" };
  });
  const premissas = ["Simulação: o projeto cadastrado não é alterado."];
  if (atraso > 0) premissas.push(`Benefícios e custos começam ${atraso} período(s) depois; o horizonte de análise não muda, então fluxos empurrados para além dele são perdidos.`);
  return {
    entrada: {
      ...e,
      investimentoInicial: e.investimentoInicial === null ? null : escala(e.investimentoInicial, fi),
      periodos: deslocados,
      tma: aj.tma !== undefined && aj.tma !== "" ? aj.tma : e.tma,
    },
    premissas,
    erros,
  };
}

export interface ProjetoComparado {
  codigo: string;
  nome: string;
  resultado: ResultadoInvestimento;
  tmaInformada: string | null;
}

/** Diferenças que impedem comparar os projetos diretamente. Nunca escolhe o "melhor" automaticamente. */
export function compararInvestimentos(projetos: readonly ProjetoComparado[]): string[] {
  const avisos: string[] = [];
  if (projetos.length < 2) return avisos;
  const horizontes = new Set(projetos.map((p) => `${p.resultado.horizonte} ${p.resultado.periodicidade}`));
  if (horizontes.size > 1) avisos.push("Os projetos têm horizontes diferentes: ROI acumulado e Payback não são diretamente comparáveis.");
  const tmas = new Set(projetos.map((p) => p.resultado.taxaPeriodo?.toFixed(8) ?? "sem TMA"));
  if (tmas.size > 1) avisos.push("Os projetos usam taxas mínimas de atratividade diferentes (ou não informadas): os VPLs não estão na mesma base.");
  const capitais = projetos.map((p) => p.resultado.investimentoTotal).filter((x): x is Decimal => x !== null);
  if (capitais.length > 1) {
    const max = Decimal.max(...capitais);
    const min = Decimal.min(...capitais);
    if (min.gt(0) && max.div(min).gt(2)) avisos.push("O capital necessário é muito diferente entre os projetos: um ROI maior pode corresponder a um ganho absoluto menor.");
  }
  if (projetos.some((p) => p.resultado.status !== "confirmada")) avisos.push("Há premissas fictícias, estimadas ou pendentes: valide os fluxos antes de decidir.");
  avisos.push("O maior ROI não é automaticamente o melhor investimento. Entre projetos economicamente compatíveis (mesmo horizonte e mesma TMA), o VPL é a referência mais relevante, sem dispensar a avaliação gerencial de risco.");
  return avisos;
}
