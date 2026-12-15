/**
 * Fase 06: inteligência de precificação e simulador financeiro (Gestor e Administrador).
 *
 * Fluxo: Supabase (sessão do usuário, RLS) → carregarParametrosProduto → motor
 * financeiro → resultado estruturado em texto. A tela só formata; nenhuma
 * fórmula fica nela. O mesmo resultado estruturado servirá ao analista de IA
 * da Fase 08, que vai explicar os números, nunca calculá-los.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type BaseCusto,
  type ClassificacaoPreco,
  type Dado,
  type Decimal,
  type LinhaMemoria,
  type Qualidade,
  CLASSIFICACOES,
  VERSAO_MOTOR,
  analisarPreco,
  classificarPreco,
  sinalContribuicao,
  type SinalContribuicao,
  compararCondicoes,
  precificarPorModalidade,
  descontoEquivalente,
  lerDecimal,
  percentualVariavelDe,
  selecionarBaseCusto,
  simularDesconto,
} from "@/modules/pricing-engine";
import { carregarParametrosProduto, carregarRateio } from "@/modules/dados/parametros";
import { paraDadoSeguro, selecionarComTexto } from "@/modules/dados/numerico";

type Texto = string | null;
const t = (v: Decimal | null | undefined): Texto => (v === null || v === undefined ? null : v.toFixed());

export interface ProdutoResumo {
  id: string;
  codigo: string;
  marca: string;
  modelo: string;
  ativo: boolean;
}

export interface CondicaoResumo {
  codigo: string;
  nome: string;
  modalidade: string;
  parcelas: number;
  prazoDias: number | null;
  taxa: Dado;
}

export interface ParametroUsado {
  chave: string;
  nome: string;
  simbolo: string;
  tipo: "moeda" | "percentual";
  valor: Texto;
  status: Dado["status"];
  motivo?: string;
  origem: string;
}

export interface CenarioDesconto {
  rotulo: string;
  desconto: string;
  precoCobrado: Texto;
  descontoReais: Texto;
  descontoEfetivo: Texto;
  despesasVariaveis: Texto;
  margemContribuicao: Texto;
  margemContribuicaoPercentual: Texto;
  resultadoOperacional: Texto;
  margemOperacional: Texto;
  reducaoMargem: Texto;
  perdaMargem: Texto;
  volumeAdicional: Texto;
  /** Explicação quando o volume adicional não é calculável. */
  volumeExplicacao: string | null;
  classificacao: ClassificacaoPreco;
  sinalContribuicao: SinalContribuicao | null;
  qualidade: { venda: Qualidade; operacional: Qualidade; comparacaoTabela: Qualidade };
}

export interface AnaliseProduto {
  versaoMotor: string;
  produto: {
    id: string;
    codigo: string;
    marca: string;
    modelo: string;
    descricao: string | null;
    categoria: string;
    capacidadeAh: string;
    fornecedor: string | null;
    categoriaDevolucao: string | null;
    ativo: boolean;
  };
  contexto: {
    dataReferencia: string;
    baseCusto: BaseCusto;
    baseCustoPolitica: BaseCusto | null;
    condicao: string;
    condicaoNome: string;
    condicaoReferencia: string | null;
  };
  parametros: ParametroUsado[];
  rateio: { despesasFixas: Dado; faturamentoPrevisto: Dado };
  preco: {
    precoTabela: Texto;
    percentualVariavel: Texto;
    precoEquilibrioContribuicao: Texto;
    precoMinimoPraticavel: Texto;
    precoEquilibrioOperacional: Texto;
    markupDivisor: Texto;
    markupMultiplicador: Texto;
    precoAlvo: Texto;
    precoAlvoComercial: Texto;
    tabela: Record<"margemContribuicao" | "margemContribuicaoPercentual" | "resultadoOperacional" | "margemOperacional" | "acrescimoSobreCusto", Texto>;
    alvo: Record<"margemContribuicao" | "margemContribuicaoPercentual" | "resultadoOperacional" | "margemOperacional" | "acrescimoSobreCusto", Texto>;
    diferencaAbsoluta: Texto;
    diferencaPercentual: Texto;
    reajusteNecessario: Texto;
    sinalContribuicao: SinalContribuicao | null;
    classificacao: ClassificacaoPreco;
    classificacaoTitulo: string;
    classificacaoExplicacao: string;
    indicadores: Record<"contribuicao" | "operacional" | "alvo" | "tabelaContribuicao" | "tabelaOperacional" | "comparacaoMeta", Qualidade>;
    erros: string[];
  };
  memoria: LinhaMemoria[];
  /** Precificação por modalidade de recebimento: mesmo C, T, V, F e L; só G muda. */
  modalidades: Array<{
    codigo: string;
    nome: string;
    modalidade: string;
    parcelas: number;
    prazoDias: number | null;
    taxa: Texto;
    taxaStatus: Dado["status"];
    custo: Texto;
    limiteCoberturaVariavel: Texto;
    equilibrioOperacional: Texto;
    precoAlvo: Texto;
    diferencaReferencia: Texto;
    diferencaReferenciaPercentual: Texto;
    ehReferencia: boolean;
    qualidade: Qualidade;
  }>;
  simulacao: {
    desconto: string;
    descontoOrigem: "informado" | "preco_negociado";
    precoNegociado: string | null;
    erroPrecoNegociado: string | null;
    principal: CenarioDesconto;
    cenarios: CenarioDesconto[];
    condicoes: Array<{
      codigo: string;
      nome: string;
      modalidade: string;
      parcelas: number;
      taxa: Texto;
      precoCobrado: Texto;
      margemContribuicao: Texto;
      resultadoOperacional: Texto;
      diferencaReferencia: Texto;
      ehReferencia: boolean;
      qualidade: Qualidade;
    }>;
  };
  faltantes: string[];
  hipoteses: string[];
  limitacoes: string[];
}

/** Produtos para o seletor (Gestor e Administrador; o RLS bloqueia os demais). */
export async function listarProdutos(client: SupabaseClient): Promise<ProdutoResumo[]> {
  const { data, error } = await client.from("produtos").select("id,codigo,marca,modelo,ativo").order("codigo");
  if (error) throw new Error(`Falha ao listar produtos: ${error.message}`);
  return (data ?? []) as ProdutoResumo[];
}

/** Condições de pagamento vigentes na data, com a taxa como texto. */
export async function listarCondicoes(client: SupabaseClient, data: string): Promise<CondicaoResumo[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Data de referência inválida");
  const { data: linhas, error } = await client
    .from("condicoes_pagamento")
    .select(selecionarComTexto(["taxa_efetiva"], ["codigo", "nome", "modalidade", "parcelas", "prazo_recebimento_dias", "status_dado"]))
    .lte("vigencia_inicio", data)
    .or(`vigencia_fim.is.null,vigencia_fim.gte.${data}`)
    .order("parcelas")
    .order("codigo");
  if (error) throw new Error(`Falha ao ler condições: ${error.message}`);
  return ((linhas ?? []) as unknown as Record<string, unknown>[]).map((l) => ({
    codigo: String(l.codigo),
    nome: String(l.nome),
    modalidade: String(l.modalidade),
    parcelas: Number(l.parcelas),
    prazoDias: l.prazo_recebimento_dias === null ? null : Number(l.prazo_recebimento_dias),
    taxa: paraDadoSeguro(l.taxa_efetiva, l.status_dado, `Taxa ${String(l.codigo)}`),
  }));
}

export const DESCONTOS_PADRAO = ["0", "0.07", "0.10"] as const;

export const HIPOTESES = [
  "H-01: vendas no cartão, inclusive parceladas, são recebidas em D+1 com a taxa já descontada (confirmado verbalmente pelo proprietário; falta evidência documental). A taxa de cada condição já inclui a antecipação, sem custo financeiro extra.",
  "O rateio das despesas fixas usa o faturamento previsto: é sempre uma estimativa.",
];

export const LIMITACOES = [
  "Todos os dados do MVP são fictícios: nenhum resultado é preço definitivo nem autorização de venda real.",
  "O resultado operacional é uma estimativa unitária; não é lucro líquido nem considera impostos sobre o lucro.",
  "O simulador não grava vendas nem altera o preço cadastrado.",
  "Bateria usada (com e sem devolução) fica fora da análise principal do MVP: evolução futura, condicionada à validação do seu impacto econômico.",
];

function volumeExplicacao(s: ReturnType<typeof simularDesconto>): string | null {
  if (s.volumeAdicional !== null) return null;
  if (s.precoCobrado === null) return "Simulação não calculada: dados faltando ou inválidos.";
  if (s.margemContribuicaoTabela !== null && s.margemContribuicaoTabela.lte(0)) {
    return "No preço de tabela a contribuição já não é positiva: não há contribuição a preservar.";
  }
  if (s.impossivelCompensar) return "Com esse desconto a contribuição por unidade é zero ou negativa: nenhum aumento de volume compensa.";
  return "Não calculável com os dados disponíveis.";
}

function cenario(rotulo: string, desconto: string, s: ReturnType<typeof simularDesconto>, precoAlvoComercial: Decimal | null, precoTabela: Decimal | null): CenarioDesconto {
  return {
    rotulo,
    desconto,
    precoCobrado: t(s.precoCobrado),
    descontoReais: s.precoCobrado && precoTabela ? t(precoTabela.minus(s.precoCobrado)) : null,
    descontoEfetivo: t(s.descontoEfetivo),
    despesasVariaveis: t(s.despesasVariaveis),
    margemContribuicao: t(s.margemContribuicao),
    margemContribuicaoPercentual: t(s.margemContribuicaoPercentual),
    resultadoOperacional: t(s.resultadoOperacional),
    margemOperacional: t(s.margemOperacional),
    reducaoMargem: t(s.reducaoMargem),
    perdaMargem: t(s.perdaMargem),
    volumeAdicional: t(s.volumeAdicional),
    volumeExplicacao: volumeExplicacao(s),
    classificacao: classificarPreco({
      margemContribuicao: s.margemContribuicao,
      resultadoOperacional: s.resultadoOperacional,
      preco: s.precoCobrado,
      precoAlvoComercial,
    }),
    sinalContribuicao: sinalContribuicao(s.margemContribuicao),
    qualidade: { venda: s.indicadores.venda, operacional: s.indicadores.operacional, comparacaoTabela: s.indicadores.comparacaoTabela },
  };
}

export interface OpcoesAnalise {
  produtoId: string;
  data: string;
  base?: BaseCusto;
  condicao?: string;
  /** Desconto como fração em texto. */
  desconto?: string;
  /** Preço negociado em texto decimal (ponto). Se válido, substitui o desconto. */
  precoNegociado?: string;
}

/** Monta a análise completa de um produto. Lança erro se o produto não existir ou não puder ser lido. */
export async function analisarProduto(client: SupabaseClient, o: OpcoesAnalise): Promise<AnaliseProduto> {
  const { data: prod, error } = await client
    .from("produtos")
    .select("id,codigo,marca,modelo,descricao,categoria,capacidade_ah:capacidade_ah::text,ativo,fornecedor:fornecedores(nome),categoria_devolucao:categorias_devolucao(nome)")
    .eq("id", o.produtoId)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler o produto: ${error.message}`);
  if (!prod) throw new Error("Produto não encontrado ou sem permissão de leitura");
  const p = prod as unknown as Record<string, unknown> & { fornecedor: { nome: string } | null; categoria_devolucao: { nome: string } | null };

  const [condicoes, rateio, base0, condicaoReferencia] = await Promise.all([
    listarCondicoes(client, o.data),
    carregarRateio(client, o.data),
    carregarParametrosProduto(client, o.produtoId, o.data),
    referenciaPolitica(client, o.data),
  ]);
  const codigoCondicao = o.condicao && condicoes.some((c) => c.codigo === o.condicao) ? o.condicao : (condicaoReferencia ?? condicoes[0]?.codigo ?? "");
  const params = codigoCondicao === condicaoReferencia ? base0 : await carregarParametrosProduto(client, o.produtoId, o.data, codigoCondicao);

  const baseCusto: BaseCusto = o.base ?? params.baseCusto ?? "aquisicao";
  const custo = selecionarBaseCusto(baseCusto, { aquisicao: params.custoAquisicao, reposicao: params.custoReposicao });
  const entradas = { ...params.entradasPreco, custo };
  const analise = analisarPreco({ ...entradas, precoTabela: params.precoTabela });
  const Var = percentualVariavelDe(entradas);

  // Simulação principal: desconto informado ou equivalente ao preço negociado.
  let desconto = o.desconto ?? "0";
  let descontoOrigem: "informado" | "preco_negociado" = "informado";
  let erroPrecoNegociado: string | null = null;
  if (o.precoNegociado) {
    const eq = descontoEquivalente(params.precoTabela, o.precoNegociado);
    if (eq.ok) {
      desconto = eq.desconto;
      descontoOrigem = "preco_negociado";
    } else erroPrecoNegociado = eq.motivo;
  }

  // Para comparar com a tabela, a referência é a condição da política (mesma base de comparação).
  const varTabela = condicaoReferencia && condicaoReferencia !== codigoCondicao ? percentualVariavelDe(base0.entradasPreco) : Var;
  const baseSim = {
    precoTabela: params.precoTabela,
    custo,
    percentualVariavel: Var,
    percentualVariavelTabela: varTabela,
    limiteVendedor: params.limiteVendedor,
    despesasFixasRateadas: entradas.despesasFixasRateadas,
  };
  const Palvo = analise.precos.precoAlvoComercial;
  const Ptab = analise.tabela.preco;
  const principal = cenario("Cenário simulado", desconto, simularDesconto({ ...baseSim, desconto }), Palvo, Ptab);
  const rotulos: Record<string, string> = { "0": "Sem desconto", "0.07": "Desconto de 7%", "0.10": "Desconto de 10%" };
  const cenarios = DESCONTOS_PADRAO.map((d) => cenario(rotulos[d]!, d, simularDesconto({ ...baseSim, desconto: d }), Palvo, Ptab));
  const ld = lerDecimal(desconto);
  if (!ld.ok || !DESCONTOS_PADRAO.some((d) => ld.valor.eq(d))) cenarios.push({ ...principal, rotulo: "Personalizado" });

  const linhasCond = compararCondicoes(
    {
      precoTabela: params.precoTabela,
      custo,
      desconto,
      limiteVendedor: params.limiteVendedor,
      tributos: entradas.tributos,
      despesasVariaveis: entradas.despesasVariaveis,
      despesasFixasRateadas: entradas.despesasFixasRateadas,
    },
    condicoes.map((c) => ({ codigo: c.codigo, nome: c.nome, taxa: c.taxa })),
    condicaoReferencia,
  );


  // Mesmo C, T, V, F e L para todas as modalidades; G vem de cada linha.
  const linhasModalidade = precificarPorModalidade(
    {
      custo,
      tributos: entradas.tributos,
      despesasVariaveis: entradas.despesasVariaveis,
      despesasFixasRateadas: entradas.despesasFixasRateadas,
      margemDesejada: entradas.margemDesejada,
    },
    condicoes.map((c) => ({ codigo: c.codigo, nome: c.nome, taxa: c.taxa })),
    condicaoReferencia,
  );

  const condAtual = condicoes.find((c) => c.codigo === codigoCondicao);
  const dataBR = o.data.split("-").reverse().join("/");
  const parametro = (chave: string, nome: string, simbolo: string, tipo: "moeda" | "percentual", d: Dado, origem: string): ParametroUsado => ({
    chave, nome, simbolo, tipo, valor: d.valor, status: d.status, motivo: d.motivo, origem,
  });
  const parametros: ParametroUsado[] = [
    parametro("precoTabela", "Preço de tabela", "Ptab", "moeda", params.precoTabela, `Cadastro de preços de tabela, vigente em ${dataBR}`),
    parametro("custoAquisicao", "Custo de aquisição", "C", "moeda", params.custoAquisicao, `Cadastro de custos de aquisição, registro mais recente até ${dataBR}`),
    parametro("custoReposicao", "Custo de reposição", "C", "moeda", params.custoReposicao, `Cadastro de custos de reposição, registro mais recente até ${dataBR}`),
    parametro("tributos", "Tributos sobre a venda", "T", "percentual", entradas.tributos, `Soma dos tributos vigentes em ${dataBR}`),
    parametro("despesasVariaveis", "Despesas variáveis operacionais", "V", "percentual", entradas.despesasVariaveis, `Soma das despesas variáveis vigentes em ${dataBR}`),
    parametro("condicaoPagamento", `Taxa de recebimento (${condAtual?.nome ?? codigoCondicao})`, "G", "percentual", entradas.condicaoPagamento, `Taxas de recebimento, vigente em ${dataBR}`),
    parametro("percentualVariavel", "Percentual variável", "Var", "percentual", Var, "Calculado: T + V + G"),
    parametro("despesasFixasRateadas", "Rateio das despesas fixas", "F", "percentual", entradas.despesasFixasRateadas ?? { valor: null, status: "pendente" }, "Calculado: despesas fixas ÷ faturamento previsto (estimativa)"),
    parametro("margemDesejada", "Margem operacional desejada", "L", "percentual", entradas.margemDesejada ?? { valor: null, status: "pendente" }, `Metas de rentabilidade vigentes em ${dataBR}`),
  ];

  const faltantes = [...new Set(analise.indicadores.comparacaoMeta.faltantes)];

  const pr = analise.precos;
  return {
    versaoMotor: VERSAO_MOTOR,
    produto: {
      id: String(p.id),
      codigo: String(p.codigo),
      marca: String(p.marca),
      modelo: String(p.modelo),
      descricao: (p.descricao as string | null) ?? null,
      categoria: String(p.categoria),
      capacidadeAh: String(p.capacidade_ah),
      fornecedor: p.fornecedor?.nome ?? null,
      categoriaDevolucao: p.categoria_devolucao?.nome ?? null,
      ativo: p.ativo === true,
    },
    contexto: {
      dataReferencia: o.data,
      baseCusto,
      baseCustoPolitica: params.baseCusto,
      condicao: codigoCondicao,
      condicaoNome: condAtual?.nome ?? codigoCondicao,
      condicaoReferencia,
    },
    parametros,
    rateio: { despesasFixas: rateio.despesasFixas, faturamentoPrevisto: rateio.faturamentoPrevisto },
    preco: {
      precoTabela: t(analise.tabela.preco) ?? params.precoTabela.valor,
      percentualVariavel: t(pr.percentualVariavel) ?? Var.valor,
      precoEquilibrioContribuicao: t(pr.precoEquilibrioContribuicao),
      precoMinimoPraticavel: t(pr.precoMinimoPraticavel),
      precoEquilibrioOperacional: t(pr.precoEquilibrioOperacional),
      markupDivisor: t(pr.markupDivisor),
      markupMultiplicador: t(pr.markupMultiplicador),
      precoAlvo: t(pr.precoAlvo),
      precoAlvoComercial: t(pr.precoAlvoComercial),
      tabela: {
        margemContribuicao: t(analise.tabela.margemContribuicao),
        margemContribuicaoPercentual: t(analise.tabela.margemContribuicaoPercentual),
        resultadoOperacional: t(analise.tabela.resultadoOperacional),
        margemOperacional: t(analise.tabela.margemOperacional),
        acrescimoSobreCusto: t(analise.tabela.acrescimoSobreCusto),
      },
      alvo: {
        margemContribuicao: t(analise.alvo.margemContribuicao),
        margemContribuicaoPercentual: t(analise.alvo.margemContribuicaoPercentual),
        resultadoOperacional: t(analise.alvo.resultadoOperacional),
        margemOperacional: t(analise.alvo.margemOperacional),
        acrescimoSobreCusto: t(analise.alvo.acrescimoSobreCusto),
      },
      diferencaAbsoluta: t(analise.diferencaAbsoluta),
      diferencaPercentual: t(analise.diferencaPercentual),
      reajusteNecessario: t(analise.reajusteNecessario),
      sinalContribuicao: analise.sinalContribuicao,
      classificacao: analise.classificacao,
      classificacaoTitulo: CLASSIFICACOES[analise.classificacao].titulo,
      classificacaoExplicacao: CLASSIFICACOES[analise.classificacao].explicacao,
      indicadores: { ...pr.indicadores, ...analise.indicadores },
      erros: analise.erros.map((e) => e.mensagem),
    },
    memoria: [...pr.memoria, ...analise.memoria],
    modalidades: linhasModalidade.map((l) => {
      const c = condicoes.find((x) => x.codigo === l.codigo)!;
      return {
        codigo: l.codigo,
        nome: l.nome,
        modalidade: c.modalidade,
        parcelas: c.parcelas,
        prazoDias: c.prazoDias,
        taxa: c.taxa.valor,
        taxaStatus: c.taxa.status,
        custo: t(l.custo),
        limiteCoberturaVariavel: t(l.limiteCoberturaVariavel),
        equilibrioOperacional: t(l.equilibrioOperacional),
        precoAlvo: t(l.precoAlvo),
        diferencaReferencia: t(l.diferencaReferencia),
        diferencaReferenciaPercentual: t(l.diferencaReferenciaPercentual),
        ehReferencia: l.ehReferencia,
        qualidade: l.qualidade.alvo,
      };
    }),
    simulacao: {
      desconto,
      descontoOrigem,
      precoNegociado: o.precoNegociado ?? null,
      erroPrecoNegociado,
      principal,
      cenarios,
      condicoes: linhasCond.map((l) => {
        const c = condicoes.find((x) => x.codigo === l.codigo)!;
        return {
          codigo: l.codigo,
          nome: l.nome,
          modalidade: c.modalidade,
          parcelas: c.parcelas,
          taxa: c.taxa.valor,
          precoCobrado: t(l.simulacao.precoCobrado),
          margemContribuicao: t(l.simulacao.margemContribuicao),
          resultadoOperacional: t(l.simulacao.resultadoOperacional),
          diferencaReferencia: t(l.diferencaReferencia),
          ehReferencia: l.ehReferencia,
          qualidade: l.simulacao.indicadores.venda,
        };
      }),
    },
    faltantes,
    hipoteses: HIPOTESES,
    limitacoes: LIMITACOES,
  };
}

async function referenciaPolitica(client: SupabaseClient, data: string): Promise<string | null> {
  const { data: linhas, error } = await client
    .from("politicas_preco")
    .select("condicao_pagamento_referencia")
    .lte("vigencia_inicio", data)
    .or(`vigencia_fim.is.null,vigencia_fim.gte.${data}`)
    .limit(1);
  if (error) throw new Error(`Falha ao ler a política: ${error.message}`);
  return (linhas?.[0]?.condicao_pagamento_referencia as string | null | undefined) ?? null;
}
