import { type Decimal, UM, precoComercialMinimo } from "./decimal";
import type { ErroCalculo } from "./erros";
import {
  type Campo,
  type Dado,
  type Qualidade,
  type Situacao,
  type StatusDado,
  type UsoEmpresarial,
  avaliarQualidade,
  lerCampo,
  qualidadeDosCampos,
} from "./qualidade";

export type { CodigoErro, ErroCalculo } from "./erros";

/** Versão do motor, gravada na memória de cálculo de cada preço. */
export const VERSAO_MOTOR = "1.7.0";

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
  /**
   * Visão do resultado inteiro (todos os indicadores pedidos). Pior status
   * entre os dados, com dado ausente contando como "pendente" (RN-Q03).
   * Para decidir sobre um número específico, use `indicadores` (REV-02).
   */
  status: StatusDado;
  /** AUD-05: a conta é matematicamente válida? */
  validadeMatematica: "valida" | "invalida";
  /** AUD-05: o resultado pode ser usado como preço da empresa? */
  usoEmpresarial: UsoEmpresarial;
  /** definitivo = liberado; provisorio = só simulação; indicativo = bloqueado. */
  situacao: Situacao;
  rotulo: string;
  faltantes: string[];
  erros: ErroCalculo[];
  /** Var = T + V + G. */
  percentualVariavel: Decimal | null;
  /** Preço de equilíbrio da contribuição: C / (1 − Var). Valor exato. */
  precoEquilibrioContribuicao: Decimal | null;
  /**
   * AUD-04: Pec arredondado para cima até o centavo. Na interface chama-se
   * "limite de cobertura dos custos variáveis": nesse preço a contribuição é
   * praticamente nula, então NÃO é um preço comercialmente sustentável.
   */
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
  /**
   * REV-02 e H-07: qualidade por indicador. Um dado ausente bloqueia só os
   * indicadores que dependem dele; os demais continuam calculados.
   * - contribuicao: Pec e preço mínimo (C, T, V, G)
   * - operacional: Peo (C, T, V, G, F)
   * - alvo: markup, preço-alvo e margens (C, T, V, G, F, L)
   */
  indicadores: {
    contribuicao: Qualidade;
    operacional: Qualidade;
    alvo: Qualidade;
  };
}

const NOMES = {
  custo: "Custo",
  tributos: "Tributos sobre a venda",
  despesasVariaveis: "Despesas variáveis operacionais",
  condicaoPagamento: "Taxa de recebimento (despesa variável financeira)",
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
  const erros: ErroCalculo[] = [];
  const memoria: LinhaMemoria[] = [];

  const campo = (chave: keyof typeof NOMES): Campo => lerCampo(NOMES[chave], entradas[chave], erros);
  const c = {
    C: campo("custo"),
    T: campo("tributos"),
    V: campo("despesasVariaveis"),
    G: campo("condicaoPagamento"),
    F: campo("despesasFixasRateadas"),
    L: campo("margemDesejada"),
  };

  if (c.C.valor !== null && c.C.valor.lte(0)) {
    erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "O custo precisa ser maior que zero." });
    c.C.invalido = true;
  }
  for (const k of ["T", "V", "G", "F", "L"] as const) {
    const p = c[k].valor;
    if (p !== null && (p.lt(0) || p.gte(1))) {
      erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: `${c[k].nome} precisa estar entre 0% e menos de 100%.` });
      c[k].invalido = true;
    }
  }

  const camposBase = [c.C, c.T, c.V, c.G];
  const camposOperacional = [...camposBase, c.F];
  const camposAlvo = [...camposOperacional, c.L];
  const pronto = (campos: readonly Campo[]) => campos.every((x) => x.valor !== null && !x.invalido);

  let erroVar = false;
  let erroVarF = false;
  let erroMD = false;

  const resultado: ResultadoPrecos = {
    versaoMotor: VERSAO_MOTOR,
    status: "pendente",
    validadeMatematica: "invalida",
    usoEmpresarial: "bloqueado",
    situacao: "indicativo",
    rotulo: "",
    faltantes: [],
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
    indicadores: {
      contribuicao: avaliarQualidade([], [], true),
      operacional: avaliarQualidade([], [], true),
      alvo: avaliarQualidade([], [], true),
    },
  };

  if (pronto(camposBase)) {
    const C = c.C.valor!;
    const Var = c.T.valor!.plus(c.V.valor!).plus(c.G.valor!);
    resultado.percentualVariavel = Var;
    memoria.push({ resultado: "Percentual variável", formula: "Var = T + V + G", valor: Var.toString() });

    if (Var.gte(1)) {
      erroVar = true;
      erros.push({
        codigo: "VARIAVEIS_EXCEDEM_100",
        mensagem: "Tributos, despesas variáveis e taxa somam 100% ou mais do preço: nenhum preço cobre o custo.",
      });
    } else {
      const Pec = C.div(UM.minus(Var));
      resultado.precoEquilibrioContribuicao = Pec;
      resultado.precoMinimoPraticavel = precoComercialMinimo(Pec);
      memoria.push(
        { resultado: "Preço de equilíbrio da contribuição", formula: "Pec = C / (1 − Var)", valor: Pec.toString() },
        {
          resultado: "Limite de cobertura dos custos variáveis (arredondado)",
          formula: "Pec arredondado para cima até o centavo",
          valor: resultado.precoMinimoPraticavel.toString(),
        },
      );

      if (pronto([c.F])) {
        const F = c.F.valor!;
        if (Var.plus(F).gte(1)) {
          erroVarF = true;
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

          if (pronto([c.L])) {
            const L = c.L.valor!;
            const MD = UM.minus(Var.plus(F).plus(L));
            if (MD.lte(0)) {
              erroMD = true;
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
                {
                  resultado: "Margem de contribuição no preço-alvo",
                  formula: "MC = P × (1 − Var) − C",
                  valor: MC.toString(),
                },
                { resultado: "Margem operacional estimada", formula: "MO = MC − F × P", valor: MO.toString() },
              );
            }
          }
        }
      }
    }
  }

  resultado.indicadores = {
    contribuicao: qualidadeDosCampos(camposBase, erroVar),
    operacional: qualidadeDosCampos(camposOperacional, erroVar || erroVarF),
    alvo: qualidadeDosCampos(camposAlvo, erroVar || erroVarF || erroMD),
  };

  const geral = qualidadeDosCampos(camposAlvo, erros.length > 0);
  resultado.status = geral.status;
  resultado.validadeMatematica = geral.validadeMatematica;
  resultado.usoEmpresarial = geral.usoEmpresarial;
  resultado.situacao = geral.situacao;
  resultado.rotulo = geral.rotulo;
  resultado.faltantes = geral.faltantes;
  return resultado;
}
