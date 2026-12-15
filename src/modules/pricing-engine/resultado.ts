/**
 * Fase 10.2: DRE gerencial projetada, lucratividade, ponto de equilíbrio mensal,
 * margem de segurança, simulação do resultado e sensibilidade.
 *
 * Projeção mensal do segmento de baterias. É planejamento: nunca resultado
 * realizado nem demonstração contábil formal. Duas fontes, nunca misturadas:
 * - consolidado: valores agregados informados pelo gestor;
 * - composição: itens previstos (produto, quantidade, preço, desconto, custo)
 *   e participação das modalidades de recebimento, calculados aqui.
 *
 * Base dos percentuais gerenciais: o FATURAMENTO = receita bruta − descontos
 * (o preço efetivamente cobrado), a mesma base do motor de precificação, em que
 * tributos, despesas e taxas são % do preço cobrado. Sem descontos, faturamento
 * = receita bruta. Percentuais sobre a receita líquida aparecem à parte.
 * Despesas fixas entram uma única vez, em valor absoluto (nunca o rateio %).
 * Lucro líquido não é apresentado: faltam componentes (resultado financeiro,
 * impostos sobre o lucro, outras atividades).
 */
import { Decimal, UM, lerDecimal, valorCobrado } from "./decimal";
import { pontoEquilibrio } from "./equilibrio";
import type { ErroCalculo } from "./erros";
import { type Dado, type Qualidade, type StatusDado, avaliarQualidade, lerDado, piorStatus } from "./qualidade";

export const VERSAO_DRE = "1.1.0";

/** Um valor de entrada com a origem identificada (de onde veio o número). */
export interface ValorComOrigem {
  dado: Dado;
  origem: string;
}

export interface EntradaProjecaoConsolidada {
  modo: "consolidado";
  receitaBruta: ValorComOrigem;
  descontos: ValorComOrigem;
  tributos: ValorComOrigem;
  cmv: ValorComOrigem;
  despesasVariaveis: ValorComOrigem;
  taxasFinanceiras: ValorComOrigem;
  despesasFixas: ValorComOrigem;
}

export interface ItemProjecao {
  codigo: string;
  /** Quantidade prevista no mês (texto decimal > 0). */
  quantidade: string;
  /** Preço de venda previsto (ou de tabela vigente), por unidade. */
  preco: ValorComOrigem;
  /** Desconto previsto, fração do preço ("0.05" = 5%). */
  desconto: string;
  /** Custo unitário (custo efetivo de aquisição vigente ou informado). */
  custo: ValorComOrigem;
}

export interface ModalidadeProjecao {
  codigo: string;
  nome: string;
  /** Participação no faturamento, fração. A soma precisa ser 1. */
  participacao: string;
  /** Taxa efetiva de recebimento (G), fração. */
  taxa: Dado;
}

export interface EntradaProjecaoComposicao {
  modo: "composicao";
  itens: ItemProjecao[];
  /** T: soma dos tributos sobre a venda vigentes, fração do faturamento. */
  tributosPercentual: ValorComOrigem;
  /** V: despesas variáveis operacionais percentuais, fração do faturamento. */
  despesasVariaveisPercentual: ValorComOrigem;
  /** Dun: despesas variáveis operacionais em reais por unidade (soma). */
  despesasUnitarias: ValorComOrigem;
  modalidades: ModalidadeProjecao[];
  /** Despesas fixas mensais atribuídas ao segmento de baterias. */
  despesasFixas: ValorComOrigem;
}

export type EntradaProjecao = EntradaProjecaoConsolidada | EntradaProjecaoComposicao;

/** Componente agregado da projeção, já em reais no mês. */
export interface Componente {
  valor: Decimal | null;
  status: StatusDado;
  origem: string;
  faltante: string | null;
}

export interface Agregado {
  modo: EntradaProjecao["modo"];
  receitaBruta: Componente;
  descontos: Componente;
  tributos: Componente;
  cmv: Componente;
  /** Parte das despesas variáveis que acompanha o faturamento (%). */
  despesasVariaveisPercentuais: Componente;
  /** Parte das despesas variáveis que acompanha a quantidade (R$/un). */
  despesasVariaveisUnitarias: Componente;
  taxasFinanceiras: Componente;
  despesasFixas: Componente;
  quantidadeTotal: Decimal | null;
  avisos: string[];
}

export type ChaveLinhaDRE =
  | "receitaBruta"
  | "descontos"
  | "faturamento"
  | "tributos"
  | "receitaLiquida"
  | "cmv"
  | "lucroBruto"
  | "despesasVariaveis"
  | "taxasFinanceiras"
  | "margemContribuicao"
  | "despesasFixas"
  | "resultadoOperacional";

export interface LinhaDRE {
  chave: ChaveLinhaDRE;
  rotulo: string;
  /** "+" receita/resultado, "−" dedução, "=" subtotal. */
  tipo: "receita" | "deducao" | "subtotal";
  valor: Decimal | null;
  /** % do faturamento (receita bruta − descontos). */
  percentualFaturamento: Decimal | null;
  /** % da receita líquida. */
  percentualReceitaLiquida: Decimal | null;
  status: StatusDado;
  origem: string;
  faltantes: string[];
}

export interface IndicadorDRE {
  valor: Decimal | null;
  qualidade: Qualidade;
  /** Explica por que o indicador não existe (margem negativa, dado ausente...). */
  motivo: string | null;
}

export interface ResultadoDRE {
  versao: string;
  modo: EntradaProjecao["modo"];
  linhas: LinhaDRE[];
  indicadores: {
    faturamento: IndicadorDRE;
    margemContribuicao: IndicadorDRE;
    margemContribuicaoPercentual: IndicadorDRE;
    lucroBrutoPercentualReceitaLiquida: IndicadorDRE;
    resultadoOperacional: IndicadorDRE;
    margemOperacional: IndicadorDRE;
    pontoEquilibrio: IndicadorDRE;
    margemSeguranca: IndicadorDRE;
    margemSegurancaPercentual: IndicadorDRE;
  };
  /** F10-R04: grau de alavancagem operacional (MC ÷ resultado operacional). */
  alavancagem: AlavancagemOperacional;
  qualidade: Qualidade;
  erros: ErroCalculo[];
  avisos: string[];
}

/**
 * Grau de alavancagem operacional (GAO) = margem de contribuição ÷ resultado operacional.
 * Só é lido como multiplicador quando o resultado operacional é positivo, e sempre
 * pressupõe a mesma estrutura de custos, preços e composição de vendas.
 */
export interface AlavancagemOperacional {
  /** GAO; nulo quando o resultado é zero, negativo ou indisponível. */
  valor: Decimal | null;
  situacao: "positivo" | "nulo" | "negativo" | "indisponivel";
  /** Razão MC ÷ RO calculada mesmo com prejuízo, apenas para transparência; não é multiplicador. */
  razaoCalculada: Decimal | null;
  explicacao: string;
}

export const PREMISSA_GAO =
  "O GAO pressupõe a mesma estrutura de custos, os mesmos preços e a mesma composição de vendas; vale para pequenas variações de volume a partir do cenário projetado.";

/** F10-R04: GAO a partir da margem de contribuição e do resultado operacional. */
export function grauAlavancagemOperacional(mc: Decimal | null, ro: Decimal | null): AlavancagemOperacional {
  if (mc === null || ro === null) {
    return { valor: null, situacao: "indisponivel", razaoCalculada: null, explicacao: "Depende da margem de contribuição e do resultado operacional, que estão incompletos." };
  }
  if (ro.isZero()) {
    return {
      valor: null,
      situacao: "nulo",
      razaoCalculada: null,
      explicacao: "Resultado operacional igual a zero: o GAO não é definido (divisão por zero). A operação está exatamente no ponto de equilíbrio.",
    };
  }
  const razao = mc.div(ro);
  if (ro.lt(0)) {
    return {
      valor: null,
      situacao: "negativo",
      razaoCalculada: razao,
      explicacao:
        "Resultado operacional negativo: a razão entre margem de contribuição e resultado não deve ser lida como multiplicador do lucro. Com prejuízo, a referência útil é a distância até o ponto de equilíbrio.",
    };
  }
  return {
    valor: razao,
    situacao: "positivo",
    razaoCalculada: razao,
    explicacao: `Com a mesma estrutura de custos, preços e composição de vendas, cada 1% de variação no faturamento por volume altera o resultado operacional em cerca de ${razao.toDecimalPlaces(2).toString().replace(".", ",")}%.`,
  };
}

/**
 * F10-R03: cada linha-base da DRE é um valor em reais e é arredondada para
 * centavos (meio para cima) quando é formada. Subtotais e indicadores saem
 * das linhas já arredondadas, de modo que a DRE sempre fecha ao centavo.
 */
function emCentavos(c: Componente): Componente {
  return c.valor === null ? c : { ...c, valor: c.valor.toDecimalPlaces(2, Decimal.ROUND_HALF_UP) };
}

const ROTULOS: Record<ChaveLinhaDRE, string> = {
  receitaBruta: "Receita bruta projetada",
  descontos: "(−) Descontos concedidos",
  faturamento: "= Faturamento (receita bruta após descontos)",
  tributos: "(−) Tributos sobre vendas",
  receitaLiquida: "= Receita líquida projetada",
  cmv: "(−) Custo das mercadorias vendidas (CMV)",
  lucroBruto: "= Lucro bruto projetado",
  despesasVariaveis: "(−) Despesas variáveis operacionais",
  taxasFinanceiras: "(−) Despesas financeiras de recebimento (taxas)",
  margemContribuicao: "= Margem de contribuição",
  despesasFixas: "(−) Despesas fixas operacionais",
  resultadoOperacional: "= Resultado operacional projetado",
};

const ZERO = new Decimal(0);

function componente(v: ValorComOrigem, nome: string, erros: ErroCalculo[], negativoProibido = true): Componente {
  const l = lerDado(v.dado);
  if (l.tipo === "ausente") {
    return { valor: null, status: "pendente", origem: v.origem, faltante: v.dado.motivo ? `${nome} (${v.dado.motivo})` : nome };
  }
  if (l.tipo === "invalido") {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    return { valor: null, status: v.dado.status, origem: v.origem, faltante: `${nome} (inválido)` };
  }
  if (negativoProibido && l.valor.lt(0)) {
    erros.push({ codigo: "DESPESA_NEGATIVA", mensagem: `${nome} não pode ser negativo.` });
    return { valor: null, status: v.dado.status, origem: v.origem, faltante: `${nome} (negativo)` };
  }
  return { valor: l.valor, status: v.dado.status, origem: v.origem, faltante: null };
}

function decimalPositivo(s: string, nome: string, erros: ErroCalculo[], permiteZero = false): Decimal | null {
  const l = lerDecimal(s);
  if (!l.ok) {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    return null;
  }
  if (permiteZero ? l.valor.lt(0) : l.valor.lte(0)) {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome} precisa ser ${permiteZero ? "maior ou igual a zero" : "maior que zero"}.` });
    return null;
  }
  return l.valor;
}

/** Transforma qualquer das duas entradas no mesmo agregado mensal (R$). */
export function agregarProjecao(e: EntradaProjecao, erros: ErroCalculo[] = []): Agregado {
  if (e.modo === "consolidado") {
    const dv = componente(e.despesasVariaveis, "Despesas variáveis previstas", erros);
    return {
      modo: "consolidado",
      receitaBruta: componente(e.receitaBruta, "Receita bruta prevista", erros),
      descontos: componente(e.descontos, "Descontos previstos", erros),
      tributos: componente(e.tributos, "Tributos previstos", erros),
      cmv: componente(e.cmv, "CMV previsto", erros),
      despesasVariaveisPercentuais: dv,
      despesasVariaveisUnitarias: { valor: ZERO, status: dv.status, origem: "Não se aplica (projeção consolidada)", faltante: null },
      taxasFinanceiras: componente(e.taxasFinanceiras, "Taxas financeiras previstas", erros),
      despesasFixas: componente(e.despesasFixas, "Despesas fixas", erros),
      quantidadeTotal: null,
      avisos: [
        "Nas simulações, as despesas variáveis e as taxas informadas são tratadas como proporcionais ao faturamento.",
      ],
    };
  }

  const avisos: string[] = [];
  const T = componente(e.tributosPercentual, "Tributos sobre a venda (%)", erros);
  const V = componente(e.despesasVariaveisPercentual, "Despesas variáveis operacionais (%)", erros);
  const Dun = componente(e.despesasUnitarias, "Despesas variáveis unitárias (R$/un)", erros);
  const DF = componente(e.despesasFixas, "Despesas fixas", erros);
  for (const [p, n] of [[T, "Tributos"], [V, "Despesas variáveis"]] as const) {
    if (p.valor !== null && p.valor.gte(1)) {
      erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: `${n} precisam estar entre 0% e menos de 100%.` });
      p.valor = null;
      p.faltante = `${n} (percentual inválido)`;
    }
  }

  let rb: Decimal | null = ZERO;
  let fat: Decimal | null = ZERO;
  let cmv: Decimal | null = ZERO;
  let qtd: Decimal | null = ZERO;
  const statusPreco: StatusDado[] = [];
  const statusCusto: StatusDado[] = [];
  const faltPreco: string[] = [];
  const faltCusto: string[] = [];
  const origensPreco = new Set<string>();
  const origensCusto = new Set<string>();
  if (e.itens.length === 0) {
    rb = fat = cmv = qtd = null;
    faltPreco.push("Nenhum item previsto na composição de vendas");
    faltCusto.push("Nenhum item previsto na composição de vendas");
  }
  for (const i of e.itens) {
    const q = decimalPositivo(i.quantidade, `Quantidade de ${i.codigo}`, erros);
    const d = lerDecimal(i.desconto);
    let desc: Decimal | null = null;
    if (!d.ok || d.valor.lt(0) || d.valor.gte(1)) erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: `Desconto de ${i.codigo} precisa estar entre 0% e menos de 100%.` });
    else desc = d.valor;
    const p = componente(i.preco, `Preço de ${i.codigo}`, erros);
    const c = componente(i.custo, `Custo de ${i.codigo}`, erros);
    statusPreco.push(p.status);
    statusCusto.push(c.status);
    origensPreco.add(i.preco.origem);
    origensCusto.add(i.custo.origem);
    if (p.faltante) faltPreco.push(p.faltante);
    if (c.faltante) faltCusto.push(c.faltante);
    if (q === null) qtd = null;
    else if (qtd !== null) qtd = qtd.plus(q);
    if (q === null || desc === null || p.valor === null || p.valor.lte(0)) {
      rb = fat = null;
      if (p.valor !== null && p.valor.lte(0)) erros.push({ codigo: "PRECO_COBRADO_INVALIDO", mensagem: `Preço de ${i.codigo} precisa ser maior que zero.` });
    } else if (rb !== null && fat !== null) {
      const cobrado = valorCobrado(p.valor.times(UM.minus(desc)));
      if (cobrado.lte(0)) erros.push({ codigo: "PRECO_COBRADO_INVALIDO", mensagem: `O desconto de ${i.codigo} leva o preço cobrado a zero.` });
      rb = rb.plus(q.times(p.valor));
      fat = fat.plus(q.times(cobrado));
    }
    if (q === null || c.valor === null || c.valor.lte(0)) cmv = null;
    else if (cmv !== null) cmv = cmv.plus(q.times(c.valor));
  }

  // Modalidades: participações precisam somar 100%.
  let taxas: Decimal | null = null;
  const statusTaxa: StatusDado[] = [];
  const faltTaxa: string[] = [];
  if (e.modalidades.length === 0) {
    faltTaxa.push("Composição das modalidades de recebimento não informada");
  } else {
    let soma = ZERO;
    let ponderada: Decimal | null = ZERO;
    for (const m of e.modalidades) {
      const part = decimalPositivo(m.participacao, `Participação de ${m.nome}`, erros);
      const g = lerDado(m.taxa);
      statusTaxa.push(m.taxa.status);
      if (part !== null) soma = soma.plus(part);
      if (g.tipo !== "valor") {
        faltTaxa.push(`Taxa de recebimento de ${m.nome}`);
        ponderada = null;
      } else if (g.valor.lt(0) || g.valor.gte(1)) {
        erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: `Taxa de ${m.nome} precisa estar entre 0% e menos de 100%.` });
        ponderada = null;
      } else if (part !== null && ponderada !== null) {
        ponderada = ponderada.plus(part.times(g.valor));
      }
    }
    if (!soma.eq(1)) {
      erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: `As participações das modalidades somam ${soma.times(100).toString()}%; precisam somar 100%.` });
      ponderada = null;
      faltTaxa.push("Participações das modalidades não somam 100%");
    }
    if (ponderada !== null && fat !== null) taxas = fat.times(ponderada);
  }

  const st = (...s: StatusDado[]) => piorStatus(s.length ? s : ["pendente"]);
  const fp = faltPreco.length ? faltPreco.join("; ") : null;
  const fc = faltCusto.length ? faltCusto.join("; ") : null;
  const join = (s: Set<string>) => [...s].join(" / ");
  if (Dun.valor !== null && Dun.valor.gt(0)) avisos.push("Despesas variáveis em reais por unidade somadas às percentuais, cada uma uma única vez.");

  return {
    modo: "composicao",
    receitaBruta: { valor: rb, status: st(...statusPreco), origem: `Itens previstos × preço (${join(origensPreco)})`, faltante: fp },
    descontos: { valor: rb !== null && fat !== null ? rb.minus(fat) : null, status: st(...statusPreco), origem: "Desconto previsto por item", faltante: fp },
    tributos: {
      valor: fat !== null && T.valor !== null ? fat.times(T.valor) : null,
      status: st(T.status, ...statusPreco),
      origem: `Faturamento × ${T.origem}`,
      faltante: T.faltante ?? fp,
    },
    cmv: { valor: cmv, status: st(...statusCusto), origem: `Quantidade × custo unitário (${join(origensCusto)})`, faltante: fc },
    despesasVariaveisPercentuais: {
      valor: fat !== null && V.valor !== null ? fat.times(V.valor) : null,
      status: st(V.status, ...statusPreco),
      origem: `Faturamento × ${V.origem}`,
      faltante: V.faltante ?? fp,
    },
    despesasVariaveisUnitarias: {
      valor: qtd !== null && Dun.valor !== null ? qtd.times(Dun.valor) : null,
      status: Dun.status,
      origem: `Quantidade × ${Dun.origem}`,
      faltante: Dun.faltante,
    },
    taxasFinanceiras: {
      valor: taxas,
      status: st(...statusTaxa, ...statusPreco),
      origem: "Faturamento × taxa de cada modalidade × participação",
      faltante: faltTaxa.length ? faltTaxa.join("; ") : fat === null ? fp : null,
    },
    despesasFixas: DF,
    quantidadeTotal: qtd,
    avisos,
  };
}

function soma(...c: Componente[]): { valor: Decimal | null; status: StatusDado; faltantes: string[] } {
  const faltantes = c.flatMap((x) => (x.faltante ? [x.faltante] : []));
  const valor = c.some((x) => x.valor === null) ? null : c.reduce((a, x) => a.plus(x.valor!), ZERO);
  return { valor, status: piorStatus(c.map((x) => x.status)), faltantes: [...new Set(faltantes)] };
}

function indicador(valor: Decimal | null, status: StatusDado[], faltantes: string[], motivo: string | null = null, invalido = false): IndicadorDRE {
  const q = avaliarQualidade(status, valor === null && !faltantes.length && !invalido ? ["indicador indisponível"] : faltantes, invalido);
  return { valor: q.calculado ? valor : null, qualidade: q, motivo: valor === null ? motivo : null };
}

/** Monta a DRE gerencial a partir do agregado. */
export function calcularDRE(bruto: Agregado, erros: ErroCalculo[] = []): ResultadoDRE {
  const a: Agregado = {
    ...bruto,
    receitaBruta: emCentavos(bruto.receitaBruta),
    descontos: emCentavos(bruto.descontos),
    tributos: emCentavos(bruto.tributos),
    cmv: emCentavos(bruto.cmv),
    despesasVariaveisPercentuais: emCentavos(bruto.despesasVariaveisPercentuais),
    despesasVariaveisUnitarias: emCentavos(bruto.despesasVariaveisUnitarias),
    taxasFinanceiras: emCentavos(bruto.taxasFinanceiras),
    despesasFixas: emCentavos(bruto.despesasFixas),
  };
  const comp = (valor: Decimal | null, origem: string, ...base: Componente[]): Componente => {
    const s = soma(...base);
    return { valor, status: s.status, origem, faltante: s.faltantes.length ? s.faltantes.join("; ") : null };
  };
  const menos = (x: Componente, ...y: Componente[]) => (x.valor === null || y.some((k) => k.valor === null) ? null : y.reduce((acc, k) => acc.minus(k.valor!), x.valor));

  const dv = comp(
    a.despesasVariaveisPercentuais.valor !== null && a.despesasVariaveisUnitarias.valor !== null
      ? a.despesasVariaveisPercentuais.valor.plus(a.despesasVariaveisUnitarias.valor)
      : null,
    a.despesasVariaveisUnitarias.valor?.gt(0) ? `${a.despesasVariaveisPercentuais.origem} + ${a.despesasVariaveisUnitarias.origem}` : a.despesasVariaveisPercentuais.origem,
    a.despesasVariaveisPercentuais,
    a.despesasVariaveisUnitarias,
  );
  const fat = comp(menos(a.receitaBruta, a.descontos), "Receita bruta − descontos", a.receitaBruta, a.descontos);
  const rl = comp(menos(fat, a.tributos), "Faturamento − tributos", fat, a.tributos);
  const lb = comp(menos(rl, a.cmv), "Receita líquida − CMV", rl, a.cmv);
  const mc = comp(menos(lb, dv, a.taxasFinanceiras), "Lucro bruto − despesas variáveis − taxas", lb, dv, a.taxasFinanceiras);
  const ro = comp(menos(mc, a.despesasFixas), "Margem de contribuição − despesas fixas", mc, a.despesasFixas);

  if (a.descontos.valor !== null && a.receitaBruta.valor !== null && a.descontos.valor.gt(a.receitaBruta.valor)) {
    erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: "Os descontos superam a receita bruta." });
  }
  const fatPositivo = fat.valor !== null && fat.valor.gt(0);
  if (fat.valor !== null && !fatPositivo) erros.push({ codigo: "PRECO_COBRADO_INVALIDO", mensagem: "O faturamento projetado precisa ser maior que zero." });

  const pct = (v: Decimal | null, base: Componente) => (v !== null && base.valor !== null && base.valor.gt(0) ? v.div(base.valor) : null);
  const linha = (chave: ChaveLinhaDRE, tipo: LinhaDRE["tipo"], c: Componente): LinhaDRE => ({
    chave,
    rotulo: ROTULOS[chave],
    tipo,
    valor: c.valor,
    percentualFaturamento: pct(c.valor, fat),
    percentualReceitaLiquida: pct(c.valor, rl),
    status: c.status,
    origem: c.origem,
    faltantes: c.faltante ? c.faltante.split("; ") : [],
  });
  const linhas: LinhaDRE[] = [
    linha("receitaBruta", "receita", a.receitaBruta),
    linha("descontos", "deducao", a.descontos),
    linha("faturamento", "subtotal", fat),
    linha("tributos", "deducao", a.tributos),
    linha("receitaLiquida", "subtotal", rl),
    linha("cmv", "deducao", a.cmv),
    linha("lucroBruto", "subtotal", lb),
    linha("despesasVariaveis", "deducao", dv),
    linha("taxasFinanceiras", "deducao", a.taxasFinanceiras),
    linha("margemContribuicao", "subtotal", mc),
    linha("despesasFixas", "deducao", a.despesasFixas),
    linha("resultadoOperacional", "subtotal", ro),
  ];

  const falt = (c: Componente) => (c.faltante ? c.faltante.split("; ") : []);
  const mcPct = fatPositivo && mc.valor !== null ? mc.valor.div(fat.valor!) : null;
  const moPct = fatPositivo && ro.valor !== null ? ro.valor.div(fat.valor!) : null;
  const lbPct = rl.valor !== null && rl.valor.gt(0) && lb.valor !== null ? lb.valor.div(rl.valor) : null;

  // Ponto de equilíbrio mensal: DF ÷ MC% global (do faturamento projetado).
  let pe: Decimal | null = null;
  let motivoPE: string | null = null;
  const faltPE = [...new Set([...falt(mc), ...falt(a.despesasFixas)])];
  if (mcPct !== null && a.despesasFixas.valor !== null) {
    if (mcPct.lte(0)) {
      motivoPE = mcPct.isZero()
        ? "Margem de contribuição nula: nenhum faturamento cobre as despesas fixas nesta composição de vendas."
        : "Margem de contribuição negativa: cada venda aumenta o prejuízo operacional; não existe ponto de equilíbrio nesta composição de vendas.";
    } else {
      const r = pontoEquilibrio(a.despesasFixas.valor.toString(), mcPct.toString());
      pe = r.faturamentoEquilibrio;
      if (pe === null) motivoPE = r.erros[0]?.mensagem ?? "Ponto de equilíbrio indisponível.";
    }
  } else if (!faltPE.length) {
    motivoPE = "Faturamento projetado inválido.";
  }
  const statusPE = [mc.status, a.despesasFixas.status];
  const ms = pe !== null && fatPositivo ? fat.valor!.minus(pe) : null;
  const msPct = ms !== null ? ms.div(fat.valor!) : null;
  const motivoMS = pe === null ? (motivoPE ?? "Depende do ponto de equilíbrio.") : null;

  const avisos = [...a.avisos];
  if (a.despesasFixas.valor !== null && a.despesasFixas.valor.isZero()) {
    avisos.push("Despesas fixas iguais a zero: o ponto de equilíbrio é zero e a margem de segurança é 100%. Confira se as despesas do segmento foram cadastradas.");
  }
  if (msPct !== null && msPct.lt(0)) avisos.push("Margem de segurança negativa: o faturamento projetado está abaixo do ponto de equilíbrio.");

  const todas = [a.receitaBruta, a.descontos, a.tributos, a.cmv, dv, a.taxasFinanceiras, a.despesasFixas];
  const qualidade = avaliarQualidade(
    todas.map((c) => c.status),
    [...new Set(todas.flatMap(falt))],
    erros.length > 0,
  );
  const inv = erros.length > 0;
  return {
    versao: VERSAO_DRE,
    modo: a.modo,
    linhas,
    indicadores: {
      faturamento: indicador(fat.valor, [fat.status], falt(fat), null, inv),
      margemContribuicao: indicador(mc.valor, [mc.status], falt(mc), null, inv),
      margemContribuicaoPercentual: indicador(mcPct, [mc.status], falt(mc), null, inv),
      lucroBrutoPercentualReceitaLiquida: indicador(lbPct, [lb.status], falt(lb), null, inv),
      resultadoOperacional: indicador(ro.valor, [ro.status], falt(ro), null, inv),
      margemOperacional: indicador(moPct, [ro.status], falt(ro), null, inv),
      pontoEquilibrio: indicador(pe, statusPE, faltPE, motivoPE, inv),
      margemSeguranca: indicador(ms, statusPE, faltPE, motivoMS, inv),
      margemSegurancaPercentual: indicador(msPct, statusPE, faltPE, motivoMS, inv),
    },
    alavancagem: inv ? grauAlavancagemOperacional(null, null) : grauAlavancagemOperacional(mc.valor, ro.valor),
    qualidade,
    erros,
    avisos,
  };
}

/** Projeção completa: agrega a entrada e monta a DRE. */
export function projetarResultado(e: EntradaProjecao): ResultadoDRE {
  const erros: ErroCalculo[] = [];
  const a = agregarProjecao(e, erros);
  return calcularDRE(a, erros);
}

// ---------------------------------------------------------------------------
// Simulação do resultado empresarial
// ---------------------------------------------------------------------------

/** Variações em fração ("0.10" = +10%, "-0.10" = −10%). Ausente = sem alteração. */
export interface AjustesSimulacao {
  /** Volume de vendas (mesmos preços e composição). */
  quantidade?: string;
  /** Faturamento via volume: mesmo efeito da quantidade, informado em reais (%). */
  faturamento?: string;
  /** Preço praticado em todos os itens; quantidades constantes. */
  preco?: string;
  cmv?: string;
  despesasFixas?: string;
  despesasVariaveis?: string;
  taxasFinanceiras?: string;
}

export const ROTULOS_AJUSTES: Record<keyof AjustesSimulacao, string> = {
  quantidade: "Quantidade vendida",
  faturamento: "Faturamento (volume)",
  preco: "Preço praticado",
  cmv: "Custo das mercadorias",
  despesasFixas: "Despesas fixas",
  despesasVariaveis: "Despesas variáveis",
  taxasFinanceiras: "Taxas financeiras",
};

export interface DiferencaIndicador {
  chave: string;
  rotulo: string;
  inicial: Decimal | null;
  simulado: Decimal | null;
  diferenca: Decimal | null;
  /** Variação relativa (simulado ÷ inicial − 1), só quando faz sentido (inicial > 0). */
  variacaoPercentual: Decimal | null;
  /** Indicadores percentuais comparam em pontos percentuais. */
  emPontosPercentuais: boolean;
}

export interface ResultadoSimulacaoEmpresarial {
  inicial: ResultadoDRE;
  simulado: ResultadoDRE;
  diferencas: DiferencaIndicador[];
  premissas: string[];
  erros: ErroCalculo[];
}

function fator(x: string | undefined, nome: string, erros: ErroCalculo[]): Decimal {
  if (x === undefined || x === "") return UM;
  const l = lerDecimal(x);
  if (!l.ok || l.valor.lte(-1)) {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: a variação precisa ser maior que −100%.` });
    return UM;
  }
  return UM.plus(l.valor);
}

function escalar(c: Componente, f: Decimal): Componente {
  return f.eq(1) ? c : { ...c, valor: c.valor === null ? null : c.valor.times(f), origem: `${c.origem} (simulado)` };
}

/** Aplica as variações ao agregado, sem tocar nos cadastros. */
export function aplicarAjustes(a: Agregado, aj: AjustesSimulacao, erros: ErroCalculo[]): { agregado: Agregado; premissas: string[] } {
  const ativo = (x?: string) => { if (x === undefined || x === "") return false; const l = lerDecimal(x); return l.ok && !l.valor.isZero(); };
  if (ativo(aj.quantidade) && ativo(aj.faturamento)) {
    erros.push({
      codigo: "VALOR_INVALIDO",
      mensagem: "Quantidade e faturamento por volume representam o mesmo efeito: use só um deles para não contar o volume duas vezes.",
    });
  }
  const fq = fator(aj.quantidade, ROTULOS_AJUSTES.quantidade, erros);
  const ff = fator(aj.faturamento, ROTULOS_AJUSTES.faturamento, erros);
  const fp = fator(aj.preco, ROTULOS_AJUSTES.preco, erros);
  const fc = fator(aj.cmv, ROTULOS_AJUSTES.cmv, erros);
  const fx = fator(aj.despesasFixas, ROTULOS_AJUSTES.despesasFixas, erros);
  const fv = fator(aj.despesasVariaveis, ROTULOS_AJUSTES.despesasVariaveis, erros);
  const ft = fator(aj.taxasFinanceiras, ROTULOS_AJUSTES.taxasFinanceiras, erros);
  const volume = fq.times(ff);
  const receita = volume.times(fp);

  const premissas = [
    "Preço praticado: altera receita, descontos, tributos, taxas e despesas percentuais; não altera quantidades nem o CMV.",
    "Quantidade ou faturamento por volume: altera todos os valores variáveis (inclusive o CMV) na mesma proporção, com preços e composição constantes.",
    "Despesas fixas: só mudam quando a variação de despesas fixas é informada.",
    "Um aumento de preço não pressupõe mudança de quantidade vendida: para simular perda de volume, informe também a quantidade.",
    "Nada é gravado: os cadastros e a projeção original não mudam.",
  ];
  if (a.modo === "consolidado") premissas.push("Projeção consolidada: despesas variáveis e taxas informadas tratadas como proporcionais ao faturamento.");

  return {
    agregado: {
      ...a,
      receitaBruta: escalar(a.receitaBruta, receita),
      descontos: escalar(a.descontos, receita),
      tributos: escalar(a.tributos, receita),
      cmv: escalar(a.cmv, volume.times(fc)),
      despesasVariaveisPercentuais: escalar(a.despesasVariaveisPercentuais, receita.times(fv)),
      despesasVariaveisUnitarias: escalar(a.despesasVariaveisUnitarias, volume.times(fv)),
      taxasFinanceiras: escalar(a.taxasFinanceiras, receita.times(ft)),
      despesasFixas: escalar(a.despesasFixas, fx),
      quantidadeTotal: a.quantidadeTotal === null ? null : a.quantidadeTotal.times(volume),
    },
    premissas,
  };
}

const INDICADORES_COMPARADOS: Array<{ chave: keyof ResultadoDRE["indicadores"]; rotulo: string; pp: boolean }> = [
  { chave: "faturamento", rotulo: "Faturamento", pp: false },
  { chave: "margemContribuicao", rotulo: "Margem de contribuição", pp: false },
  { chave: "margemContribuicaoPercentual", rotulo: "Margem de contribuição (%)", pp: true },
  { chave: "resultadoOperacional", rotulo: "Resultado operacional", pp: false },
  { chave: "margemOperacional", rotulo: "Margem operacional (%)", pp: true },
  { chave: "pontoEquilibrio", rotulo: "Ponto de equilíbrio mensal", pp: false },
  { chave: "margemSeguranca", rotulo: "Margem de segurança (R$)", pp: false },
  { chave: "margemSegurancaPercentual", rotulo: "Margem de segurança (%)", pp: true },
];

export function compararDRE(inicial: ResultadoDRE, simulado: ResultadoDRE): DiferencaIndicador[] {
  return INDICADORES_COMPARADOS.map(({ chave, rotulo, pp }) => {
    const i = inicial.indicadores[chave].valor;
    const s = simulado.indicadores[chave].valor;
    const diferenca = i !== null && s !== null ? s.minus(i) : null;
    const variacaoPercentual = !pp && i !== null && s !== null && i.gt(0) ? s.div(i).minus(1) : null;
    return { chave, rotulo, inicial: i, simulado: s, diferenca, variacaoPercentual, emPontosPercentuais: pp };
  });
}

/**
 * Simula alterações sobre uma projeção. Na composição de vendas, a participação
 * das modalidades pode ser trocada (`modalidades`): a taxa é recalculada pelo motor.
 */
export function simularResultadoEmpresarial(
  e: EntradaProjecao,
  ajustes: AjustesSimulacao,
  modalidades?: ModalidadeProjecao[],
): ResultadoSimulacaoEmpresarial {
  const errosIni: ErroCalculo[] = [];
  const a0 = agregarProjecao(e, errosIni);
  const inicial = calcularDRE(a0, errosIni);

  const erros: ErroCalculo[] = [];
  let base = a0;
  if (modalidades && e.modo === "composicao") base = agregarProjecao({ ...e, modalidades }, erros);
  else if (modalidades && e.modo === "consolidado") {
    erros.push({ codigo: "VALOR_INVALIDO", mensagem: "A composição das modalidades só pode ser alterada em projeções por composição de vendas." });
  }
  const { agregado, premissas } = aplicarAjustes(base, ajustes, erros);
  const simulado = calcularDRE(agregado, erros);
  if (modalidades && e.modo === "composicao") premissas.push("Composição das modalidades de recebimento alterada na simulação.");
  return { inicial, simulado, diferencas: compararDRE(inicial, simulado), premissas, erros: [...errosIni, ...erros] };
}

// ---------------------------------------------------------------------------
// Análise de sensibilidade
// ---------------------------------------------------------------------------

export interface CenarioSensibilidade {
  codigo: string;
  rotulo: string;
  ajustes: AjustesSimulacao;
  /** O que fica constante neste cenário. */
  constantes: string;
  resultado: ResultadoDRE;
}

export const CENARIOS_SENSIBILIDADE: ReadonlyArray<Omit<CenarioSensibilidade, "resultado">> = [
  { codigo: "fat-20", rotulo: "Faturamento −20%", ajustes: { faturamento: "-0.20" }, constantes: "Preços, composição das vendas, despesas fixas e percentuais." },
  { codigo: "fat-10", rotulo: "Faturamento −10%", ajustes: { faturamento: "-0.10" }, constantes: "Preços, composição das vendas, despesas fixas e percentuais." },
  { codigo: "base", rotulo: "Cenário inicial", ajustes: {}, constantes: "Todas as premissas da projeção." },
  { codigo: "fat+10", rotulo: "Faturamento +10%", ajustes: { faturamento: "0.10" }, constantes: "Preços, composição das vendas, despesas fixas e percentuais." },
  { codigo: "fat+20", rotulo: "Faturamento +20%", ajustes: { faturamento: "0.20" }, constantes: "Preços, composição das vendas, despesas fixas e percentuais." },
  { codigo: "cmv+5", rotulo: "Custos de aquisição +5%", ajustes: { cmv: "0.05" }, constantes: "Faturamento, preços, quantidades e demais despesas." },
  { codigo: "fixas+10", rotulo: "Despesas fixas +10%", ajustes: { despesasFixas: "0.10" }, constantes: "Faturamento, preços, quantidades e despesas variáveis." },
  { codigo: "taxas-20", rotulo: "Despesas financeiras −20%", ajustes: { taxasFinanceiras: "-0.20" }, constantes: "Faturamento, preços, quantidades e demais despesas." },
];

export function analisarSensibilidade(e: EntradaProjecao): CenarioSensibilidade[] {
  const errosBase: ErroCalculo[] = [];
  const a0 = agregarProjecao(e, errosBase);
  return CENARIOS_SENSIBILIDADE.map((c) => {
    const erros = [...errosBase];
    const { agregado } = aplicarAjustes(a0, c.ajustes, erros);
    return { ...c, resultado: calcularDRE(agregado, erros) };
  });
}
