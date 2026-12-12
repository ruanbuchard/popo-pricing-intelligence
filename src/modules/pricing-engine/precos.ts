import { type Decimal, UM, precoComercialMinimo } from "./decimal";
import type { ErroCalculo } from "./erros";
import {
  type Dado,
  ROTULOS_USO,
  type StatusDado,
  type UsoEmpresarial,
  lerDado,
  piorStatus,
  usoEmpresarial,
} from "./qualidade";

export type { CodigoErro, ErroCalculo } from "./erros";

/** Versão do motor, gravada na memória de cálculo de cada preço. */
export const VERSAO_MOTOR = "1.1.0";

/** Entradas do cálculo de preço. Percentuais como fração em texto ("0.10" = 10%). */
export interface EntradasPreco {
  /** C: custo da base escolhida (aquisição ou reposição), em reais. */
  custo: Dado;
  /** T: tributos sobre a venda, % do preço. */
  tributos: Dado;
  /** V: despesas variáveis percentuais (comissão, garantia...), % do preço. */
  despesasVariaveis: Dado;
  /** G: taxa efetiva da condição de pagamento, % do preço. */
  condicaoPagamento: Dado;
  /** F: despesas fixas rateadas, % do preço. Só para Peo e preço-alvo. */
  despesasFixasRateadas?: Dado;
  /** L: margem desejada, % do preço. Só para o preço-alvo. */
  margemDesejada?: Dado;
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
  /** AUD-05: a conta é matematicamente válida? */
  validadeMatematica: "valida" | "invalida";
  /** AUD-05: o resultado pode ser usado como preço da empresa? */
  usoEmpresarial: UsoEmpresarial;
  /** definitivo = liberado; provisorio = só simulação; indicativo = bloqueado. */
  situacao: "definitivo" | "provisorio" | "indicativo";
  rotulo: string;
  faltantes: string[];
  erros: ErroCalculo[];
  /** Var = T + V + G. */
  percentualVariavel: Decimal | null;
  /** Preço de equilíbrio da contribuição: C / (1 − Var). Valor exato. */
  precoEquilibrioContribuicao: Decimal | null;
  /** AUD-04: menor preço praticável em centavos, arredondado para cima a partir de Pec. */
  precoMinimoPraticavel: Decimal | null;
  /** Preço de equilíbrio operacional estimado: C / (1 − (Var + F)). */
  precoEquilibrioOperacional: Decimal | null;
  /** Markup divisor: 1 − (Var + F + L). */
  markupDivisor: Decimal | null;
  /** Preço-alvo exato: C / MD. */
  precoAlvo: Decimal | null;
  /** AUD-04: preço-alvo em centavos, arredondado para cima (não perde margem). */
  precoAlvoComercial: Decimal | null;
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
  custo: "Custo",
  tributos: "Tributos sobre a venda",
  despesasVariaveis: "Despesas variáveis",
  condicaoPagamento: "Taxa da condição de pagamento",
  despesasFixasRateadas: "Despesas fixas rateadas",
  margemDesejada: "Margem desejada",
} as const;

/** Margem de contribuição em reais: P × (1 − Var) − C. */
export function margemContribuicao(preco: Decimal, percentualVariavel: Decimal, custo: Decimal): Decimal {
  return preco.times(UM.minus(percentualVariavel)).minus(custo);
}

/**
 * Calcula os preços de referência de uma bateria pelo markup divisor.
 * Valores exatos ficam em precisão total; preços comerciais são arredondados
 * para cima até o centavo; a exibição usa o módulo de formatação.
 */
export function calcularPrecos(entradas: EntradasPreco): ResultadoPrecos {
  const faltantes: string[] = [];
  const erros: ErroCalculo[] = [];
  const memoria: LinhaMemoria[] = [];
  const statusUsados: StatusDado[] = [];

  const ler = (chave: keyof typeof NOMES): Decimal | null => {
    const dado = entradas[chave];
    if (dado) statusUsados.push(dado.status);
    const l = lerDado(dado);
    if (l.tipo === "ausente") {
      faltantes.push(dado?.motivo ? `${NOMES[chave]} (${dado.motivo})` : NOMES[chave]);
      return null;
    }
    if (l.tipo === "invalido") {
      erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${NOMES[chave]}: ${l.motivo}.` });
      return null;
    }
    return l.valor;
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
    if (p !== null && (p.lt(0) || p.gte(1))) {
      erros.push({
        codigo: "PERCENTUAL_INVALIDO",
        mensagem: `${NOMES[chave]} precisa estar entre 0% e menos de 100%.`,
      });
    }
  }

  const resultado: ResultadoPrecos = {
    versaoMotor: VERSAO_MOTOR,
    status: piorStatus(statusUsados),
    validadeMatematica: "invalida",
    usoEmpresarial: "bloqueado",
    situacao: "indicativo",
    rotulo: ROTULOS_USO.bloqueado,
    faltantes,
    erros,
    percentualVariavel: null,
    precoEquilibrioContribuicao: null,
    precoMinimoPraticavel: null,
    precoEquilibrioOperacional: null,
    markupDivisor: null,
    precoAlvo: null,
    precoAlvoComercial: null,
    markupMultiplicador: null,
    margemContribuicaoAlvo: null,
    margemContribuicaoAlvoPercentual: null,
    margemOperacionalAlvo: null,
    memoria,
  };

  const finalizar = (): ResultadoPrecos => {
    resultado.validadeMatematica = erros.length === 0 ? "valida" : "invalida";
    resultado.usoEmpresarial = usoEmpresarial(statusUsados, erros.length === 0 && faltantes.length === 0);
    resultado.situacao = { liberado: "definitivo", somente_simulacao: "provisorio", bloqueado: "indicativo" }[
      resultado.usoEmpresarial
    ] as ResultadoPrecos["situacao"];
    resultado.rotulo = ROTULOS_USO[resultado.usoEmpresarial];
    return resultado;
  };

  if (erros.length > 0 || C === null || T === null || V === null || G === null) {
    return finalizar();
  }

  const Var = T.plus(V).plus(G);
  resultado.percentualVariavel = Var;
  memoria.push({ resultado: "Percentual variável", formula: "Var = T + V + G", valor: Var.toString() });

  if (Var.gte(1)) {
    erros.push({
      codigo: "VARIAVEIS_EXCEDEM_100",
      mensagem: "Tributos, despesas variáveis e taxa somam 100% ou mais do preço: nenhum preço cobre o custo.",
    });
    return finalizar();
  }

  const Pec = C.div(UM.minus(Var));
  resultado.precoEquilibrioContribuicao = Pec;
  resultado.precoMinimoPraticavel = precoComercialMinimo(Pec);
  memoria.push(
    { resultado: "Preço de equilíbrio da contribuição", formula: "Pec = C / (1 − Var)", valor: Pec.toString() },
    {
      resultado: "Preço mínimo praticável",
      formula: "Pec arredondado para cima até o centavo",
      valor: resultado.precoMinimoPraticavel.toString(),
    },
  );

  if (F !== null) {
    if (Var.plus(F).gte(1)) {
      erros.push({
        codigo: "SOMA_EXCEDE_100",
        mensagem: "Variáveis e despesas fixas rateadas somam 100% ou mais do preço.",
      });
      return finalizar();
    }
    const Peo = C.div(UM.minus(Var.plus(F)));
    resultado.precoEquilibrioOperacional = Peo;
    memoria.push({
      resultado: "Preço de equilíbrio operacional estimado",
      formula: "Peo = C / (1 − (Var + F))",
      valor: Peo.toString(),
    });
  }

  if (F !== null && L !== null) {
    const MD = UM.minus(Var.plus(F).plus(L));
    if (MD.lte(0)) {
      erros.push({
        codigo: "SOMA_EXCEDE_100",
        mensagem:
          "Variáveis, despesas fixas e margem desejada somam 100% ou mais do preço. Reduza a margem desejada para calcular o preço-alvo.",
      });
      return finalizar();
    }
    const P = C.div(MD);
    const MC = margemContribuicao(P, Var, C);
    const MO = MC.minus(F.times(P));
    resultado.markupDivisor = MD;
    resultado.precoAlvo = P;
    resultado.precoAlvoComercial = precoComercialMinimo(P);
    resultado.markupMultiplicador = UM.div(MD);
    resultado.margemContribuicaoAlvo = MC;
    resultado.margemContribuicaoAlvoPercentual = MC.div(P);
    resultado.margemOperacionalAlvo = MO;
    memoria.push(
      { resultado: "Markup divisor", formula: "MD = 1 − (Var + F + L)", valor: MD.toString() },
      { resultado: "Preço-alvo", formula: "Palvo = C / MD", valor: P.toString() },
      {
        resultado: "Preço-alvo comercial",
        formula: "Palvo arredondado para cima até o centavo",
        valor: resultado.precoAlvoComercial.toString(),
      },
      { resultado: "Markup multiplicador", formula: "MM = 1 / MD", valor: UM.div(MD).toString() },
      { resultado: "Margem de contribuição no preço-alvo", formula: "MC = P × (1 − Var) − C", valor: MC.toString() },
      { resultado: "Margem operacional estimada", formula: "MO = MC − F × P", valor: MO.toString() },
    );
  }

  return finalizar();
}
