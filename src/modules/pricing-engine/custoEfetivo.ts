/**
 * Fase 10.1: custo efetivo de aquisição e despesas variáveis em reais por unidade.
 *
 * Custo efetivo = mercadoria + frete + seguro + tributos não recuperáveis
 *   + outras despesas de aquisição − desconto do fornecedor − bonificação
 *   − créditos recuperáveis.
 * O detalhamento é opcional: sem ele, o custo consolidado continua valendo.
 * Compras por boleto: nenhum encargo é presumido. Taxas de cartão e PIX nunca
 * entram aqui (são despesas variáveis financeiras da venda).
 */
import { type Decimal, lerDecimal } from "./decimal";
import type { ErroCalculo } from "./erros";
import { type Dado, lerDado, piorStatus } from "./qualidade";

export interface ComponentesCusto {
  valorMercadoria: string;
  frete?: string | null;
  seguro?: string | null;
  tributosNaoRecuperaveis?: string | null;
  outrasDespesas?: string | null;
  descontoFornecedor?: string | null;
  bonificacao?: string | null;
  creditosRecuperaveis?: string | null;
}

export interface LinhaComposicaoCusto {
  chave: keyof ComponentesCusto;
  rotulo: string;
  /** +1 soma, −1 subtrai. */
  sinal: 1 | -1;
  valor: Decimal;
}

export interface ResultadoCustoEfetivo {
  custoEfetivo: Decimal | null;
  linhas: LinhaComposicaoCusto[];
  erros: ErroCalculo[];
}

export const COMPONENTES_CUSTO: ReadonlyArray<{ chave: keyof ComponentesCusto; rotulo: string; sinal: 1 | -1 }> = [
  { chave: "valorMercadoria", rotulo: "Valor da mercadoria", sinal: 1 },
  { chave: "frete", rotulo: "Frete de aquisição", sinal: 1 },
  { chave: "seguro", rotulo: "Seguro", sinal: 1 },
  { chave: "tributosNaoRecuperaveis", rotulo: "Tributos não recuperáveis", sinal: 1 },
  { chave: "outrasDespesas", rotulo: "Outras despesas atribuíveis", sinal: 1 },
  { chave: "descontoFornecedor", rotulo: "Desconto do fornecedor", sinal: -1 },
  { chave: "bonificacao", rotulo: "Bonificação (hipótese H-10)", sinal: -1 },
  { chave: "creditosRecuperaveis", rotulo: "Créditos tributários recuperáveis (hipótese H-10)", sinal: -1 },
];

/** Soma os componentes informados. Componente vazio não vira zero: simplesmente não existe. */
export function comporCustoEfetivo(c: ComponentesCusto): ResultadoCustoEfetivo {
  const erros: ErroCalculo[] = [];
  const linhas: LinhaComposicaoCusto[] = [];
  let total: Decimal | null = null;
  for (const d of COMPONENTES_CUSTO) {
    const bruto = c[d.chave];
    if (bruto === undefined || bruto === null || bruto === "") {
      if (d.chave === "valorMercadoria") erros.push({ codigo: "VALOR_INVALIDO", mensagem: "Valor da mercadoria: informe o valor para detalhar o custo." });
      continue;
    }
    const l = lerDecimal(bruto);
    if (!l.ok) {
      erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${d.rotulo}: ${l.motivo}.` });
      continue;
    }
    if (l.valor.lt(0)) {
      erros.push({ codigo: "DESPESA_NEGATIVA", mensagem: `${d.rotulo} não pode ser negativo. Use o campo de desconto para reduções.` });
      continue;
    }
    if (d.chave === "valorMercadoria" && l.valor.lte(0)) {
      erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "O valor da mercadoria precisa ser maior que zero." });
      continue;
    }
    linhas.push({ chave: d.chave, rotulo: d.rotulo, sinal: d.sinal, valor: l.valor });
    const assinado = d.sinal === 1 ? l.valor : l.valor.neg();
    total = total === null ? assinado : total.plus(assinado);
  }
  if (erros.length || total === null) return { custoEfetivo: null, linhas, erros };
  if (total.lte(0)) {
    return {
      custoEfetivo: null,
      linhas,
      erros: [{ codigo: "CUSTO_INVALIDO", mensagem: "Os descontos e créditos superam os valores de aquisição: o custo efetivo precisa ser maior que zero." }],
    };
  }
  return { custoEfetivo: total, linhas, erros };
}

/**
 * Custo unitário usado no preço: custo da base (C) + despesas variáveis em reais
 * por unidade (Dun). Sem despesa unitária cadastrada, devolve o próprio custo
 * (compatível com os cenários da v0.9.0). Despesa unitária pendente deixa o
 * resultado pendente: somar só as conhecidas esconderia o que falta.
 */
export function custoComDespesasUnitarias(custo: Dado, despesasUnitarias: readonly Dado[]): Dado {
  if (despesasUnitarias.length === 0) return custo;
  const c = lerDado(custo);
  if (c.tipo !== "valor") return custo;
  let total = c.valor;
  for (const d of despesasUnitarias) {
    const l = lerDado(d);
    if (l.tipo === "ausente") return { valor: null, status: "pendente", motivo: "despesa variável unitária sem valor" };
    if (l.tipo === "invalido" || l.valor.lt(0)) return { valor: null, status: "pendente", motivo: "despesa variável unitária inválida" };
    total = total.plus(l.valor);
  }
  return { valor: total.toString(), status: piorStatus([custo.status, ...despesasUnitarias.map((d) => d.status)]) };
}

export interface PontoHistoricoCusto {
  vigenciaInicio: string;
  custo: Dado;
}

export interface VariacaoCusto {
  vigenciaInicio: string;
  custo: Decimal | null;
  status: Dado["status"];
  /** Diferença para o registro anterior (em reais). Null no primeiro registro ou com dado ausente. */
  variacao: Decimal | null;
  /** Diferença relativa ao registro anterior, fração. */
  variacaoPercentual: Decimal | null;
}

/**
 * Evolução do histórico registrado de um custo, em ordem de vigência. Compara
 * cada registro com o anterior; não interpola nem preenche lacunas.
 */
export function evolucaoCustos(pontos: readonly PontoHistoricoCusto[]): VariacaoCusto[] {
  const ordenados = [...pontos].sort((a, b) => a.vigenciaInicio.localeCompare(b.vigenciaInicio));
  let anterior: Decimal | null = null;
  return ordenados.map((p) => {
    const l = lerDado(p.custo);
    const custo = l.tipo === "valor" ? l.valor : null;
    const variacao = custo !== null && anterior !== null ? custo.minus(anterior) : null;
    const variacaoPercentual = variacao !== null && anterior !== null && anterior.gt(0) ? variacao.div(anterior) : null;
    anterior = custo;
    return { vigenciaInicio: p.vigenciaInicio, custo, status: p.custo.status, variacao, variacaoPercentual };
  });
}
