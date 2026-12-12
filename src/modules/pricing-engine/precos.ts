import { type Decimal, UM } from "./decimal";
import { type Dado, type StatusDado, piorStatus, valorDe } from "./qualidade";

/** Versão do motor, gravada na memória de cálculo de cada preço. */
export const VERSAO_MOTOR = "1.0.0";

/** Entradas do cálculo de preço. Percentuais como fração (10% = 0,10). */
export interface EntradasPreco {
  /** C: custo de aquisição em reais. */
  custo: Dado;
  /** T: tributos sobre a venda, % do preço. */
  tributos: Dado;
  /** V: despesas variáveis (comissão, garantia...), % do preço. */
  despesasVariaveis: Dado;
  /** G: taxa efetiva da condição de pagamento, % do preço. */
  condicaoPagamento: Dado;
  /** F: despesas fixas rateadas, % do preço. Só para Peo e preço-alvo. */
  despesasFixasRateadas?: Dado;
  /** L: margem desejada, % do preço. Só para o preço-alvo. */
  margemDesejada?: Dado;
}

export type CodigoErro =
  | "CUSTO_INVALIDO"
  | "PERCENTUAL_INVALIDO"
  | "VARIAVEIS_EXCEDEM_100"
  | "SOMA_EXCEDE_100"
  | "DESCONTO_INVALIDO"
  | "MARGEM_MEDIA_NAO_POSITIVA";

export interface ErroCalculo {
  codigo: CodigoErro;
  mensagem: string;
}

export interface LinhaMemoria {
  resultado: string;
  formula: string;
  /** Valor com precisão total, sem arredondamento. */
  valor: string;
}

export interface ResultadoPrecos {
  versaoMotor: string;
  /** Pior status entre os dados usados (RN-Q03). */
  status: StatusDado;
  /** "indicativo" quando falta algum dado (RN-Q03); a lista está em `faltantes`. */
  situacao: "definitivo" | "indicativo";
  faltantes: string[];
  erros: ErroCalculo[];
  /** Var = T + V + G. */
  percentualVariavel: Decimal | null;
  /** Preço de equilíbrio da contribuição: C / (1 − Var). */
  precoEquilibrioContribuicao: Decimal | null;
  /** Preço de equilíbrio operacional estimado: C / (1 − (Var + F)). */
  precoEquilibrioOperacional: Decimal | null;
  /** Markup divisor: 1 − (Var + F + L). */
  markupDivisor: Decimal | null;
  /** Preço-alvo: C / MD. */
  precoAlvo: Decimal | null;
  /** Markup multiplicador: 1 / MD. */
  markupMultiplicador: Decimal | null;
  /** Margem de contribuição no preço-alvo, em reais e em % do preço. */
  margemContribuicaoAlvo: Decimal | null;
  margemContribuicaoAlvoPercentual: Decimal | null;
  /** Margem operacional estimada no preço-alvo: MC − F × P. */
  margemOperacionalAlvo: Decimal | null;
  memoria: LinhaMemoria[];
}

const NOMES = {
  custo: "Custo de aquisição",
  tributos: "Tributos sobre a venda",
  despesasVariaveis: "Despesas variáveis",
  condicaoPagamento: "Taxa da condição de pagamento",
  despesasFixasRateadas: "Despesas fixas rateadas",
  margemDesejada: "Margem desejada",
} as const;

function percentualValido(p: Decimal): boolean {
  return p.gte(0) && p.lte(1);
}

/** Margem de contribuição em reais: P × (1 − Var) − C. */
export function margemContribuicao(preco: Decimal, percentualVariavel: Decimal, custo: Decimal): Decimal {
  return preco.times(UM.minus(percentualVariavel)).minus(custo);
}

/**
 * Calcula os preços de referência de uma bateria pelo markup divisor.
 * Não arredonda nada: o arredondamento é feito só na exibição.
 */
export function calcularPrecos(entradas: EntradasPreco): ResultadoPrecos {
  const faltantes: string[] = [];
  const erros: ErroCalculo[] = [];
  const memoria: LinhaMemoria[] = [];
  const statusUsados: StatusDado[] = [];

  const ler = (chave: keyof typeof NOMES): Decimal | null => {
    const dado = entradas[chave];
    if (!dado) {
      faltantes.push(NOMES[chave]);
      return null;
    }
    statusUsados.push(dado.status);
    const v = valorDe(dado);
    if (v === null) {
      faltantes.push(dado.motivo ? `${NOMES[chave]} (${dado.motivo})` : NOMES[chave]);
    }
    return v;
  };

  const C = ler("custo");
  const T = ler("tributos");
  const V = ler("despesasVariaveis");
  const G = ler("condicaoPagamento");
  const F = ler("despesasFixasRateadas");
  const L = ler("margemDesejada");

  if (C !== null && C.lte(0)) {
    erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "O custo precisa ser maior que zero." });
  }
  for (const [chave, p] of [
    ["tributos", T],
    ["despesasVariaveis", V],
    ["condicaoPagamento", G],
    ["despesasFixasRateadas", F],
    ["margemDesejada", L],
  ] as const) {
    if (p !== null && !percentualValido(p)) {
      erros.push({
        codigo: "PERCENTUAL_INVALIDO",
        mensagem: `${NOMES[chave]} precisa estar entre 0% e 100%.`,
      });
    }
  }

  const resultado: ResultadoPrecos = {
    versaoMotor: VERSAO_MOTOR,
    status: piorStatus(statusUsados),
    situacao: "indicativo",
    faltantes,
    erros,
    percentualVariavel: null,
    precoEquilibrioContribuicao: null,
    precoEquilibrioOperacional: null,
    markupDivisor: null,
    precoAlvo: null,
    markupMultiplicador: null,
    margemContribuicaoAlvo: null,
    margemContribuicaoAlvoPercentual: null,
    margemOperacionalAlvo: null,
    memoria,
  };

  const essenciaisOk = C !== null && T !== null && V !== null && G !== null;
  if (erros.length > 0 || !essenciaisOk) {
    resultado.situacao = "indicativo";
    return resultado;
  }

  const Var = T.plus(V).plus(G);
  resultado.percentualVariavel = Var;
  memoria.push({ resultado: "Percentual variável", formula: "Var = T + V + G", valor: Var.toString() });

  if (Var.gte(1)) {
    erros.push({
      codigo: "VARIAVEIS_EXCEDEM_100",
      mensagem:
        "Tributos, despesas variáveis e taxa somam 100% ou mais do preço: nenhum preço cobre o custo.",
    });
    return resultado;
  }

  const Pec = C.div(UM.minus(Var));
  resultado.precoEquilibrioContribuicao = Pec;
  memoria.push({ resultado: "Preço de equilíbrio da contribuição", formula: "Pec = C / (1 − Var)", valor: Pec.toString() });

  if (F !== null) {
    if (Var.plus(F).gte(1)) {
      erros.push({
        codigo: "SOMA_EXCEDE_100",
        mensagem: "Variáveis e despesas fixas rateadas somam 100% ou mais do preço.",
      });
    } else {
      const Peo = C.div(UM.minus(Var.plus(F)));
      resultado.precoEquilibrioOperacional = Peo;
      memoria.push({
        resultado: "Preço de equilíbrio operacional estimado",
        formula: "Peo = C / (1 − (Var + F))",
        valor: Peo.toString(),
      });
    }
  }

  if (F !== null && L !== null && !erros.some((e) => e.codigo === "SOMA_EXCEDE_100")) {
    const MD = UM.minus(Var.plus(F).plus(L));
    if (MD.lte(0)) {
      erros.push({
        codigo: "SOMA_EXCEDE_100",
        mensagem:
          "Variáveis, despesas fixas e margem desejada somam 100% ou mais do preço. Reduza a margem desejada para calcular o preço-alvo.",
      });
    } else {
      const P = C.div(MD);
      const MC = margemContribuicao(P, Var, C);
      const MO = MC.minus(F.times(P));
      resultado.markupDivisor = MD;
      resultado.precoAlvo = P;
      resultado.markupMultiplicador = UM.div(MD);
      resultado.margemContribuicaoAlvo = MC;
      resultado.margemContribuicaoAlvoPercentual = MC.div(P);
      resultado.margemOperacionalAlvo = MO;
      memoria.push(
        { resultado: "Markup divisor", formula: "MD = 1 − (Var + F + L)", valor: MD.toString() },
        { resultado: "Preço-alvo", formula: "Palvo = C / MD", valor: P.toString() },
        { resultado: "Markup multiplicador", formula: "MM = 1 / MD", valor: UM.div(MD).toString() },
        { resultado: "Margem de contribuição no preço-alvo", formula: "MC = P × (1 − Var) − C", valor: MC.toString() },
        { resultado: "Margem operacional estimada", formula: "MO = MC − F × P", valor: MO.toString() },
      );
    }
  }

  resultado.situacao = faltantes.length === 0 && erros.length === 0 ? "definitivo" : "indicativo";
  return resultado;
}

