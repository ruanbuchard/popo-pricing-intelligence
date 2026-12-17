/**
 * Fase 08: contexto financeiro enviado ao modelo.
 *
 * Funções puras que transformam os resultados oficiais (já calculados pelo motor)
 * em uma lista mínima de evidências com identificadores estáveis. Nada é
 * recalculado aqui: só seleção, rotulagem e formatação para leitura.
 * Fora do contexto: ids internos (UUID), e-mails, nomes de usuários, chaves e logs.
 */
import type { DashboardConsolidado } from "@/modules/analise/painel";
import type { AnaliseProduto, CenarioDesconto } from "@/modules/analise/precificacao";
import type { AnaliseDRE, DRETexto } from "@/modules/analise/resultado";
import type { AnaliseInvestimentos, AnaliseRentabilidade, IndicadoresInvestimentoTexto } from "@/modules/analise/rentabilidade";
import { CLASSIFICACOES, Decimal, type StatusDado, formatarMarkup, formatarMoeda, formatarPercentual } from "@/modules/pricing-engine";

export type TipoContexto = "catalogo" | "produto" | "simulacao" | "dre" | "rentabilidade" | "investimentos";
export type Unidade = "moeda" | "percentual" | "quantidade" | "multiplicador" | "texto";
/** fato_simulado: resultado do motor com os dados cadastrados; estimativa: depende de previsão (rateio); premissa: parâmetro cadastrado. */
export type Natureza = "fato_simulado" | "estimativa" | "premissa";

export interface Evidencia {
  id: string;
  rotulo: string;
  /** Valor oficial em texto decimal (sem perda), ou null se ausente. */
  valor: string | null;
  /** Valor formatado em pt-BR para leitura. */
  exibicao: string;
  unidade: Unidade;
  natureza: Natureza;
  status: StatusDado | null;
}

export interface ContextoIA {
  tipo: TipoContexto;
  titulo: string;
  versaoMotor: string;
  /** Linhas curtas que identificam os parâmetros da análise (data, modalidade, base de custo...). */
  parametros: Array<{ rotulo: string; valor: string }>;
  evidencias: Evidencia[];
  /** Códigos dos produtos presentes no contexto (identificadores estáveis). */
  produtos: Array<{ codigo: string; nome: string; situacao: string; qualidade: string }>;
  alertas: string[];
  pendencias: string[];
  hipoteses: string[];
  limitacoes: string[];
  avisos: string[];
}

const ROTULO_BASE = { aquisicao: "Custo de aquisição", reposicao: "Custo de reposição" } as const;
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

function exibir(valor: string | null, unidade: Unidade): string {
  if (valor === null) return "pendente";
  switch (unidade) {
    case "moeda":
      return formatarMoeda(valor);
    case "percentual":
      return formatarPercentual(valor);
    case "multiplicador":
      return formatarMarkup(valor);
    case "quantidade":
      // QA-04: decimal em pt-BR ("1,67", não "1.67"), sem arredondar nem separar milhar.
      return /^-?\d+\.\d+$/.test(valor) ? valor.replace(".", ",") : valor;
    default:
      return valor;
  }
}

export function ev(id: string, rotulo: string, valor: string | number | null, unidade: Unidade, natureza: Natureza, status: StatusDado | null = null): Evidencia {
  const v = valor === null ? null : String(valor);
  return { id, rotulo, valor: v, exibicao: exibir(v, unidade), unidade, natureza, status };
}

/** Avisos obrigatórios em todo contexto (a IA interpreta simulações, não resultados realizados). */
export const AVISOS_GERAIS = [
  "Todos os dados são fictícios, criados para demonstração. Não representam a Popô Baterias.",
  "Os resultados são simulações do motor financeiro com os parâmetros cadastrados, por unidade vendida.",
  "Não há dados de volume vendido, faturamento realizado, apuração de lucro líquido nem DRE.",
  "Margem de contribuição não é lucro: cobre custos variáveis; o resultado operacional é uma estimativa (rateio das despesas fixas pelo faturamento previsto).",
  "Os efeitos econômicos das baterias usadas ainda não foram validados e não entram nos indicadores.",
];

export function contextoCatalogo(p: DashboardConsolidado): ContextoIA {
  const i = p.indicadores;
  const c = p.contexto;
  const r = p.premissas;
  const e: Evidencia[] = [
    ev("catalogo.produtosAtivos", "Produtos ativos no filtro", i.produtosAtivos, "quantidade", "fato_simulado"),
    ev("catalogo.produtosComPendencias", "Produtos com dados financeiros pendentes", i.produtosComPendencias, "quantidade", "fato_simulado"),
    ev("catalogo.abaixoEquilibrio", "Produtos abaixo do equilíbrio operacional estimado", i.abaixoEquilibrio.quantidade, "quantidade", "estimativa"),
    ev("catalogo.abaixoEquilibrio.avaliados", "Produtos avaliados quanto ao equilíbrio operacional", i.abaixoEquilibrio.avaliados, "quantidade", "fato_simulado"),
    ev("catalogo.abaixoAlvo", "Produtos abaixo do preço-alvo", i.abaixoAlvo.quantidade, "quantidade", "estimativa"),
    ev("catalogo.abaixoAlvo.avaliados", "Produtos avaliados quanto ao preço-alvo", i.abaixoAlvo.avaliados, "quantidade", "fato_simulado"),
    ev("catalogo.margemContribuicaoMedia", "Margem de contribuição média simulada (média aritmética simples, não ponderada por vendas)", i.margemContribuicaoMedia.valor, "percentual", "fato_simulado", i.margemContribuicaoMedia.qualidade?.status ?? null),
    ev("catalogo.margemContribuicaoMedia.considerados", "Produtos considerados na margem média", i.margemContribuicaoMedia.considerados, "quantidade", "fato_simulado"),
    ev("catalogo.reajusteMedio", "Reajuste médio necessário dos produtos abaixo do preço-alvo (média simples; não é recomendação de aumento uniforme)", i.reajusteMedio.valor, "percentual", "estimativa", i.reajusteMedio.qualidade?.status ?? null),
    ev("catalogo.reajusteMedio.considerados", "Produtos considerados no reajuste médio", i.reajusteMedio.considerados, "quantidade", "fato_simulado"),
    ev("premissa.despesasFixas", "Despesas fixas atribuídas às baterias (mês)", r.despesasFixas.valor, "moeda", "premissa", r.despesasFixas.status),
    ev("premissa.faturamentoPrevisto", "Faturamento previsto (mês)", r.faturamentoPrevisto.valor, "moeda", "premissa", r.faturamentoPrevisto.status),
    ev("premissa.rateioDespesasFixas", "Rateio estimado das despesas fixas sobre o preço", r.rateioDespesasFixas.valor, "percentual", "estimativa", r.rateioDespesasFixas.status),
    ev("premissa.margemOperacionalDesejada", "Margem operacional desejada (meta)", r.margemOperacionalDesejada.valor, "percentual", "premissa", r.margemOperacionalDesejada.status),
  ];
  for (const d of p.descontos.cenarios) {
    const pct = Math.round(Number(d.desconto) * 100);
    e.push(ev(`catalogo.desconto.${pct}.margemContribuicaoMedia`, `Margem de contribuição média com desconto de ${pct}% (mesmo conjunto de ${p.descontos.considerados} produtos)`, d.margemContribuicaoMedia, "percentual", "fato_simulado"));
  }
  for (const d of p.distribuicao) {
    e.push(ev(`catalogo.distribuicao.${d.classificacao}`, `Produtos na situação "${d.titulo}" (categorias exclusivas)`, d.quantidade, "quantidade", "fato_simulado"));
  }
  for (const x of p.produtos) {
    const b = `produto.${x.codigo}`;
    e.push(
      ev(`${b}.custo`, `${x.codigo}: ${ROTULO_BASE[c.baseCusto].toLowerCase()}`, x.custo, "moeda", "premissa", x.qualidade.status),
      ev(`${b}.precoAtual`, `${x.codigo}: preço atual de tabela`, x.precoAtual, "moeda", "premissa", x.qualidade.status),
      ev(`${b}.equilibrioOperacional`, `${x.codigo}: preço de equilíbrio operacional estimado`, x.equilibrioOperacional, "moeda", "estimativa", x.qualidade.status),
      ev(`${b}.precoAlvo`, `${x.codigo}: preço-alvo`, x.precoAlvo, "moeda", "estimativa", x.qualidade.status),
      ev(`${b}.margemContribuicao`, `${x.codigo}: margem de contribuição unitária (R$)`, x.margemContribuicao, "moeda", "fato_simulado", x.qualidade.status),
      ev(`${b}.margemContribuicaoPercentual`, `${x.codigo}: margem de contribuição (%)`, x.margemContribuicaoPercentual, "percentual", "fato_simulado", x.qualidade.status),
      ev(`${b}.resultadoOperacional`, `${x.codigo}: resultado operacional estimado por unidade (R$)`, x.resultadoOperacional, "moeda", "estimativa", x.qualidade.status),
      ev(`${b}.reajusteNecessario`, `${x.codigo}: reajuste necessário para o preço-alvo`, x.reajusteNecessario, "percentual", "estimativa", x.qualidade.status),
    );
  }
  return {
    tipo: "catalogo",
    titulo: "Diagnóstico do catálogo",
    versaoMotor: p.versaoMotor,
    parametros: [
      { rotulo: "Data de referência", valor: dataBR(c.dataReferencia) },
      { rotulo: "Modalidade de recebimento", valor: `${c.modalidade.nome}${c.modalidade.ehReferencia ? " (referência das metas)" : ""}` },
      { rotulo: "Base de custo", valor: ROTULO_BASE[c.baseCusto] },
      { rotulo: "Categoria", valor: c.categoria ?? "Todas" },
      { rotulo: "Fornecedor", valor: c.fornecedor?.nome ?? "Todos" },
    ],
    evidencias: e,
    produtos: p.produtos.map((x) => ({ codigo: x.codigo, nome: x.nome, situacao: x.classificacaoTitulo, qualidade: x.qualidade.status })),
    alertas: p.alertas.map((a) => `${a.titulo}: ${a.descricao}${a.produtos.length ? ` (${a.produtos.join(", ")})` : ""}`),
    pendencias: p.faltantes.map((f) => `${f.produto}: falta ${f.itens.join(", ")}`),
    hipoteses: p.hipoteses,
    limitacoes: p.limitacoes,
    avisos: [...AVISOS_GERAIS, ...p.avisosInterpretacao.textos.filter((t) => !AVISOS_GERAIS.includes(t))],
  };
}

function evidenciasProduto(a: AnaliseProduto): Evidencia[] {
  const cod = a.produto.codigo;
  const b = `produto.${cod}`;
  const pr = a.preco;
  const qual = pr.indicadores.comparacaoMeta.status;
  const e: Evidencia[] = [];
  for (const x of a.parametros) {
    const natureza: Natureza = x.chave === "despesasFixasRateadas" ? "estimativa" : "premissa";
    const unidade: Unidade = x.tipo === "moeda" ? "moeda" : "percentual";
    const id = ["precoTabela", "custoAquisicao", "custoReposicao"].includes(x.chave) ? `${b}.${x.chave}` : `premissa.${x.chave}`;
    e.push(ev(id, x.chave.startsWith("custo") || x.chave === "precoTabela" ? `${cod}: ${x.nome.toLowerCase()}` : x.nome, x.valor, unidade, natureza, x.status));
  }
  e.push(
    ev(`${b}.precoEquilibrioContribuicao`, `${cod}: preço de equilíbrio da contribuição (cobre só custo e despesas variáveis)`, pr.precoEquilibrioContribuicao, "moeda", "fato_simulado", pr.indicadores.contribuicao.status),
    ev(`${b}.equilibrioOperacional`, `${cod}: preço de equilíbrio operacional estimado`, pr.precoEquilibrioOperacional, "moeda", "estimativa", pr.indicadores.operacional.status),
    ev(`${b}.markupMultiplicador`, `${cod}: markup multiplicador sobre o custo para atingir a meta`, pr.markupMultiplicador, "multiplicador", "estimativa", pr.indicadores.alvo.status),
    ev(`${b}.precoAlvo`, `${cod}: preço-alvo comercial`, pr.precoAlvoComercial, "moeda", "estimativa", pr.indicadores.alvo.status),
    ev(`${b}.margemContribuicao`, `${cod}: margem de contribuição unitária no preço atual (R$)`, pr.tabela.margemContribuicao, "moeda", "fato_simulado", pr.indicadores.tabelaContribuicao.status),
    ev(`${b}.margemContribuicaoPercentual`, `${cod}: margem de contribuição no preço atual (%)`, pr.tabela.margemContribuicaoPercentual, "percentual", "fato_simulado", pr.indicadores.tabelaContribuicao.status),
    ev(`${b}.resultadoOperacional`, `${cod}: resultado operacional estimado por unidade no preço atual (R$)`, pr.tabela.resultadoOperacional, "moeda", "estimativa", pr.indicadores.tabelaOperacional.status),
    ev(`${b}.margemOperacional`, `${cod}: margem operacional estimada no preço atual (%)`, pr.tabela.margemOperacional, "percentual", "estimativa", pr.indicadores.tabelaOperacional.status),
    ev(`${b}.acrescimoSobreCusto`, `${cod}: acréscimo do preço atual sobre o custo (%)`, pr.tabela.acrescimoSobreCusto, "percentual", "fato_simulado", pr.indicadores.tabelaContribuicao.status),
    ev(`${b}.reajusteNecessario`, `${cod}: reajuste necessário para o preço-alvo`, pr.reajusteNecessario, "percentual", "estimativa", qual),
    ev(`${b}.situacao`, `${cod}: situação financeira no preço atual`, pr.classificacaoTitulo, "texto", "fato_simulado", qual),
  );
  for (const m of a.modalidades) {
    const id = `modalidade.${m.codigo}`;
    e.push(
      ev(`${id}.taxa`, `Taxa de recebimento: ${m.nome}`, m.taxa, "percentual", "premissa", m.taxaStatus),
      ev(`${id}.precoAlvo`, `${cod}: preço-alvo em ${m.nome}`, m.precoAlvo, "moeda", "estimativa", m.qualidade.status),
      ev(`${id}.equilibrioOperacional`, `${cod}: equilíbrio operacional em ${m.nome}`, m.equilibrioOperacional, "moeda", "estimativa", m.qualidade.status),
    );
  }
  return e;
}

function parametrosProduto(a: AnaliseProduto) {
  return [
    { rotulo: "Produto", valor: `${a.produto.codigo} · ${a.produto.marca} ${a.produto.modelo}` },
    { rotulo: "Data de referência", valor: dataBR(a.contexto.dataReferencia) },
    { rotulo: "Modalidade de recebimento", valor: `${a.contexto.condicaoNome}${a.contexto.condicao === a.contexto.condicaoReferencia ? " (referência das metas)" : ""}` },
    { rotulo: "Base de custo", valor: ROTULO_BASE[a.contexto.baseCusto] },
  ];
}

function comum(a: AnaliseProduto) {
  return {
    versaoMotor: a.versaoMotor,
    produtos: [{ codigo: a.produto.codigo, nome: `${a.produto.marca} ${a.produto.modelo}`, situacao: a.preco.classificacaoTitulo, qualidade: a.preco.indicadores.comparacaoMeta.status }],
    alertas: [a.preco.classificacaoExplicacao, ...a.preco.erros],
    pendencias: a.faltantes.map((f) => `${a.produto.codigo}: falta ${f}`),
    hipoteses: a.hipoteses,
    limitacoes: a.limitacoes.filter((l) => !/^Bateria usada/.test(l)),
    avisos: AVISOS_GERAIS,
  };
}

export function contextoProduto(a: AnaliseProduto): ContextoIA {
  return { tipo: "produto", titulo: `Análise do produto ${a.produto.codigo}`, parametros: parametrosProduto(a), evidencias: evidenciasProduto(a), ...comum(a) };
}

function evidenciasCenario(prefixo: string, rotulo: string, c: CenarioDesconto): Evidencia[] {
  const q = c.qualidade.venda.status;
  const e = [
    ev(`${prefixo}.desconto`, `${rotulo}: desconto aplicado`, c.desconto, "percentual", "premissa"),
    ev(`${prefixo}.precoCobrado`, `${rotulo}: preço cobrado`, c.precoCobrado, "moeda", "fato_simulado", q),
    ev(`${prefixo}.descontoReais`, `${rotulo}: desconto em reais`, c.descontoReais, "moeda", "fato_simulado", q),
    ev(`${prefixo}.margemContribuicao`, `${rotulo}: margem de contribuição unitária (R$)`, c.margemContribuicao, "moeda", "fato_simulado", q),
    ev(`${prefixo}.margemContribuicaoPercentual`, `${rotulo}: margem de contribuição (%)`, c.margemContribuicaoPercentual, "percentual", "fato_simulado", q),
    ev(`${prefixo}.reducaoContribuicaoReais`, `${rotulo}: redução da contribuição unitária em reais frente ao preço de tabela`, c.reducaoMargem, "moeda", "fato_simulado", q),
    ev(`${prefixo}.reducaoContribuicaoPercentual`, `${rotulo}: redução percentual da contribuição unitária em reais (variação percentual, não pontos percentuais)`, c.perdaMargem, "percentual", "fato_simulado", q),
    ev(`${prefixo}.volumeAdicional`, `${rotulo}: volume adicional necessário para manter a contribuição total`, c.volumeAdicional, "percentual", "fato_simulado", q),
    ev(`${prefixo}.resultadoOperacional`, `${rotulo}: resultado operacional estimado por unidade (R$)`, c.resultadoOperacional, "moeda", "estimativa", c.qualidade.operacional.status),
    ev(`${prefixo}.situacao`, `${rotulo}: situação financeira`, CLASSIFICACOES[c.classificacao].titulo, "texto", "fato_simulado", q),
  ];
  return e;
}

export function contextoSimulacao(a: AnaliseProduto): ContextoIA {
  const s = a.simulacao;
  const cod = a.produto.codigo;
  const base = evidenciasProduto(a).filter((x) =>
    [`produto.${cod}.precoTabela`, `produto.${cod}.custoAquisicao`, `produto.${cod}.custoReposicao`, `produto.${cod}.precoAlvo`, `produto.${cod}.equilibrioOperacional`, `produto.${cod}.margemContribuicao`, `produto.${cod}.margemContribuicaoPercentual`, `produto.${cod}.resultadoOperacional`, "premissa.percentualVariavel", "premissa.despesasFixasRateadas", "premissa.margemDesejada", "premissa.condicaoPagamento"].includes(x.id),
  );
  const e: Evidencia[] = [...base, ...evidenciasCenario("simulacao.principal", "Cenário simulado", s.principal)];
  for (const c of s.cenarios) {
    if (c.rotulo === "Personalizado") continue;
    const pct = Math.round(Number(c.desconto) * 100);
    e.push(...evidenciasCenario(`simulacao.desconto${pct}`, c.rotulo, c));
  }
  for (const l of s.condicoes) {
    const id = `simulacao.modalidade.${l.codigo}`;
    e.push(
      ev(`${id}.taxa`, `Taxa de recebimento: ${l.nome}`, l.taxa, "percentual", "premissa", l.qualidade.status),
      ev(`${id}.margemContribuicao`, `Mesmo preço cobrado em ${l.nome}: margem de contribuição unitária (R$)`, l.margemContribuicao, "moeda", "fato_simulado", l.qualidade.status),
      ev(`${id}.resultadoOperacional`, `Mesmo preço cobrado em ${l.nome}: resultado operacional estimado (R$)`, l.resultadoOperacional, "moeda", "estimativa", l.qualidade.status),
    );
  }
  const parametros = [
    ...parametrosProduto(a),
    { rotulo: "Desconto simulado", valor: `${formatarPercentual(s.desconto)}${s.descontoOrigem === "preco_negociado" ? " (equivalente ao preço negociado)" : ""}` },
  ];
  const volume = s.principal.volumeExplicacao ? [`Volume adicional: ${s.principal.volumeExplicacao}`] : [];
  const c = comum(a);
  return { tipo: "simulacao", titulo: `Simulação do produto ${cod}`, parametros, evidencias: e, ...c, alertas: [...c.alertas, ...volume] };
}

/**
 * Fase 09 (F08-R01): fundamentos não numéricos citáveis pelo modelo.
 * Hipóteses, pendências e alertas recebem ids estáveis (hipotese.1, pendencia.1,
 * alerta.1) para que riscos e recomendações apoiados neles possam ser rastreados.
 * Eles não substituem indicadores: um fato ou estimativa continua exigindo
 * ao menos uma evidência numérica do motor.
 */
// ---------------------------------------------------------------------------
// Fase 10: DRE gerencial projetada, simulação empresarial e sensibilidade.
// ---------------------------------------------------------------------------

/** Avisos obrigatórios do contexto de DRE: projeção mensal fictícia, não resultado realizado. */
export const AVISOS_DRE = [
  "Todos os dados são fictícios, criados para demonstração. Não representam a Popô Baterias.",
  "A DRE é uma projeção gerencial mensal do segmento de baterias, não um resultado realizado nem uma demonstração contábil formal.",
  "Não há lucro líquido: faltam despesas financeiras, outras receitas e impostos sobre o lucro.",
  "Os percentuais gerenciais são sobre o faturamento (receita bruta menos descontos); há também percentuais sobre a receita líquida.",
  "O ponto de equilíbrio pressupõe a mesma composição de vendas e a mesma estrutura de custos da projeção. É diferente do preço de equilíbrio de cada bateria.",
  "Os efeitos econômicos das baterias usadas ainda não foram validados e não entram nos indicadores.",
];

const NOME_INDICADOR: Record<string, { rotulo: string; unidade: Unidade }> = {
  faturamento: { rotulo: "Faturamento projetado (receita bruta menos descontos)", unidade: "moeda" },
  margemContribuicao: { rotulo: "Margem de contribuição global projetada (R$)", unidade: "moeda" },
  margemContribuicaoPercentual: { rotulo: "Margem de contribuição global (% do faturamento)", unidade: "percentual" },
  lucroBrutoPercentualReceitaLiquida: { rotulo: "Lucro bruto (% da receita líquida)", unidade: "percentual" },
  resultadoOperacional: { rotulo: "Resultado operacional projetado (R$)", unidade: "moeda" },
  margemOperacional: { rotulo: "Margem operacional projetada (% do faturamento)", unidade: "percentual" },
  pontoEquilibrio: { rotulo: "Ponto de equilíbrio mensal (faturamento)", unidade: "moeda" },
  margemSeguranca: { rotulo: "Margem de segurança (R$)", unidade: "moeda" },
  margemSegurancaPercentual: { rotulo: "Margem de segurança (% do faturamento)", unidade: "percentual" },
};

function evidenciasDRE(d: DRETexto, prefixo: string, rotuloPrefixo: string): Evidencia[] {
  const e: Evidencia[] = [];
  for (const l of d.linhas) {
    const rot = `${rotuloPrefixo}${l.rotulo.replace(/^\(?[−=+]\)?\s*/, "").replace(/^= /, "")}`;
    e.push(ev(`${prefixo}.linha.${l.chave}`, rot, l.valor, "moeda", "estimativa", l.status));
    if (l.chave !== "faturamento" && l.chave !== "receitaBruta") {
      e.push(ev(`${prefixo}.linha.${l.chave}.percentualFaturamento`, `${rot} (% do faturamento)`, l.percentualFaturamento, "percentual", "estimativa", l.status));
    }
    if (["lucroBruto", "margemContribuicao", "resultadoOperacional", "cmv"].includes(l.chave)) {
      e.push(ev(`${prefixo}.linha.${l.chave}.percentualReceitaLiquida`, `${rot} (% da receita líquida)`, l.percentualReceitaLiquida, "percentual", "estimativa", l.status));
    }
  }
  for (const [k, ind] of Object.entries(d.indicadores)) {
    const n = NOME_INDICADOR[k];
    if (!n || k === "faturamento" || k === "margemContribuicao" || k === "resultadoOperacional") continue;
    e.push(ev(`${prefixo}.indicador.${k}`, `${rotuloPrefixo}${n.rotulo}`, ind.valor, n.unidade, "estimativa", ind.qualidade.status));
  }
  return e;
}

export function contextoDRE(a: AnaliseDRE): ContextoIA {
  const p = a.projecao;
  const e = evidenciasDRE(a.dre, "dre", "");
  if (a.dre.alavancagem.valor !== null) {
    e.push(ev("dre.indicador.grauAlavancagemOperacional", "Grau de alavancagem operacional (margem de contribuição ÷ resultado operacional)", a.dre.alavancagem.valor, "multiplicador", "estimativa"));
  }
  for (const s of a.sensibilidade) {
    if (s.codigo === "base") continue;
    const b = `sensibilidade.${s.codigo}`;
    e.push(
      ev(`${b}.resultadoOperacional`, `Cenário "${s.rotulo}": resultado operacional`, s.resultadoOperacional, "moeda", "estimativa"),
      ev(`${b}.margemOperacional`, `Cenário "${s.rotulo}": margem operacional`, s.margemOperacional, "percentual", "estimativa"),
      ev(`${b}.margemSegurancaPercentual`, `Cenário "${s.rotulo}": margem de segurança`, s.margemSegurancaPercentual, "percentual", "estimativa"),
    );
  }
  const parametros = [
    { rotulo: "Projeção", valor: `${p.codigo} · ${p.nome}` },
    { rotulo: "Competência", valor: dataBR(p.competencia).slice(3) },
    {
      rotulo: "Modo",
      valor: p.modo === "consolidado" ? "Projeção agregada informada pelo gestor (não decorre do catálogo)" : "Composição prevista de vendas (quantidades × preços e custos vigentes)",
    },
    { rotulo: "Despesas fixas", valor: a.criterioDespesasFixas },
  ];
  const alertas = [...a.dre.avisos, ...a.dre.erros];
  if (a.dre.alavancagem.situacao !== "positivo") alertas.push(`Grau de alavancagem operacional: ${a.dre.alavancagem.explicacao}`);
  else parametros.push({ rotulo: "Premissa do GAO", valor: a.dre.alavancagem.premissa });
  for (const [k, ind] of Object.entries(a.dre.indicadores)) if (ind.motivo) alertas.push(`${NOME_INDICADOR[k]?.rotulo ?? k}: ${ind.motivo}`);
  if (a.simulacao) {
    parametros.push({ rotulo: "Simulação", valor: a.simulacao.premissas.join(" ") || "Sem variações" });
    for (const d of a.simulacao.diferencas) {
      const u: Unidade = d.emPontosPercentuais ? "percentual" : "moeda";
      e.push(
        ev(`simulacao.${d.chave}.simulado`, `Cenário simulado: ${d.rotulo.toLowerCase()}`, d.simulado, u, "estimativa"),
        ev(`simulacao.${d.chave}.diferenca`, `Diferença simulado − inicial: ${d.rotulo.toLowerCase()}${d.emPontosPercentuais ? " (pontos percentuais)" : ""}`, d.diferenca, u, "estimativa"),
      );
    }
    alertas.push(...a.simulacao.erros);
  }
  const pendencias = [...new Set(a.dre.linhas.flatMap((l) => l.faltantes))];
  const hipoteses = [
    "Projeção mensal fictícia: quantidades, preços e despesas previstos não são vendas realizadas.",
    "Nas simulações e na sensibilidade, despesas variáveis e taxas acompanham o faturamento; preço e volume não se influenciam automaticamente.",
    ...(p.modo === "composicao" ? ["A composição das modalidades de recebimento informada se mantém no mês."] : []),
  ];
  return {
    tipo: "dre",
    titulo: `DRE gerencial projetada ${p.codigo}`,
    versaoMotor: `DRE ${a.versao}`,
    parametros,
    evidencias: e,
    produtos: [],
    alertas,
    pendencias,
    hipoteses,
    limitacoes: [
      "Rentabilidade sobre o capital, ROI, Payback, VPL e TIR ficam nas telas Rentabilidade e ROI e investimentos, não nesta DRE.",
      "Outras atividades e serviços da empresa não entram: só o segmento de baterias.",
    ],
    avisos: AVISOS_DRE,
  };
}

export type TipoFundamento = "hipotese" | "pendencia" | "alerta";
export interface Fundamento {
  id: string;
  tipo: TipoFundamento;
  texto: string;
}

export function fundamentosDoContexto(c: Pick<ContextoIA, "hipoteses" | "pendencias" | "alertas">): Fundamento[] {
  const lista = (tipo: TipoFundamento, textos: string[]) => textos.map((texto, i) => ({ id: `${tipo}.${i + 1}`, tipo, texto }));
  return [...lista("hipotese", c.hipoteses), ...lista("pendencia", c.pendencias), ...lista("alerta", c.alertas)];
}

/** Versão enviada ao modelo: só o necessário (sem valores brutos duplicados nem campos de interface). */
export function contextoParaModelo(c: ContextoIA) {
  return {
    tipo: c.tipo,
    titulo: c.titulo,
    versaoMotor: c.versaoMotor,
    parametros: c.parametros,
    evidencias: c.evidencias.map((x) => ({ id: x.id, rotulo: x.rotulo, valor: x.exibicao, natureza: x.natureza, qualidade: x.status })),
    produtos: c.produtos,
    fundamentos: fundamentosDoContexto(c),
    limitacoes: c.limitacoes,
    avisos: c.avisos,
  };
}

// ---------------------------------------------------------------------------
// Fase 11: rentabilidade operacional e investimentos
// ---------------------------------------------------------------------------

export const AVISOS_FASE11 = [
  "Todos os dados são fictícios, criados para demonstração. Não representam a Popô Baterias.",
  "Projeções não são resultados realizados nem garantia de retorno.",
  "Lucratividade (margem sobre as vendas) é diferente de rentabilidade (retorno sobre o capital empregado).",
  "Resultado operacional não é lucro líquido nem fluxo de caixa.",
];

export function contextoRentabilidade(a: AnaliseRentabilidade): ContextoIA {
  const p = a.projecao;
  const e: Evidencia[] = [
    ev("rentabilidade.faturamento", "Faturamento projetado do mês", a.faturamento, "moeda", "estimativa", a.qualidadeDRE),
    ev("rentabilidade.margemContribuicao", "Margem de contribuição projetada do mês", a.margemContribuicao, "moeda", "estimativa", a.qualidadeDRE),
    ev("rentabilidade.resultadoOperacional", "Resultado operacional projetado do mês", a.resultadoOperacional, "moeda", "estimativa", a.qualidadeDRE),
    ev("rentabilidade.margemOperacional", "Margem operacional (resultado ÷ faturamento)", a.margemOperacional, "percentual", "estimativa", a.qualidadeDRE),
    ev("rentabilidade.capital", a.capitalBase.tipo === "medio" ? "Capital operacional médio do período" : "Capital operacional informado (posição de referência)", a.capitalBase.valor, "moeda", "premissa", a.capitalBase.status),
    ev("rentabilidade.giroCapital", "Giro do capital no mês (faturamento ÷ capital)", a.giroCapital, "multiplicador", "estimativa"),
    ev("rentabilidade.retornoOperacional", "Retorno operacional mensal sobre o capital informado", a.retornoOperacional, "percentual", "estimativa"),
    ev("rentabilidade.retornoAnualSimples", "Retorno anual simples (mensal × 12, premissa de 12 meses iguais e capital constante)", a.retornoAnualSimples, "percentual", "estimativa"),
  ];
  for (const pos of a.posicoes) {
    for (const c of pos.componentes) e.push(ev(`capital.${pos.momento}.${c.chave}`, `${c.tipo === "passivo" ? "Passivo operacional" : "Ativo operacional"}: ${c.rotulo}`, c.valor, "moeda", "premissa", pos.status));
    e.push(ev(`capital.${pos.momento}.liquido`, `Capital operacional líquido (${pos.momento})`, pos.capital, "moeda", "premissa", pos.status));
  }
  const alertas = [...a.capitalBase.erros, ...(a.motivo ? [a.motivo] : [])];
  return {
    tipo: "rentabilidade",
    titulo: `Rentabilidade operacional projetada ${p.codigo}`,
    versaoMotor: `Rentabilidade ${a.versao}`,
    parametros: [
      { rotulo: "Projeção da DRE", valor: `${p.codigo} · ${p.nome}` },
      { rotulo: "Mês", valor: dataBR(p.competencia).slice(3) },
      { rotulo: "Segmento", valor: a.segmento },
      { rotulo: "Base do capital", valor: a.capitalBase.descricao },
    ],
    evidencias: e,
    produtos: [],
    alertas,
    pendencias: [...new Set(a.capitalBase.faltantes)],
    hipoteses: a.premissas,
    limitacoes: [
      "Não é ROIC contábil, ROE nem ROA: o capital é o capital operacional informado, não o patrimônio líquido nem o ativo total.",
      "Não há lucro líquido apurado: não existe rentabilidade líquida.",
      "Giro do capital não é giro de estoque.",
    ],
    avisos: AVISOS_FASE11,
  };
}

function evidenciasInvestimento(prefixo: string, nome: string, i: IndicadoresInvestimentoTexto, periodicidade: "mensal" | "anual"): Evidencia[] {
  const per = periodicidade === "mensal" ? "meses" : "anos";
  const lista = [
    ev(`${prefixo}.investimentoTotal`, `${nome}: investimento total no período 0`, i.investimentoTotal, "moeda", "premissa"),
    ev(`${prefixo}.beneficioLiquido`, `${nome}: soma dos fluxos incrementais do horizonte`, i.beneficioLiquidoAcumulado, "moeda", "estimativa"),
    ev(`${prefixo}.ganhoLiquido`, `${nome}: ganho líquido (fluxos − investimento)`, i.ganhoLiquido, "moeda", "estimativa"),
    ev(`${prefixo}.roi`, `${nome}: ROI acumulado no horizonte`, i.roi, "percentual", "estimativa"),
    ev(`${prefixo}.payback`, `${nome}: Payback simples (${per}, fluxos no fim do período)`, i.paybackPeriodo, "quantidade", "estimativa"),
    ev(`${prefixo}.paybackInterpolado`, `${nome}: Payback interpolado (${per}, só sob hipótese de fluxo uniforme)`, i.paybackInterpolado === null ? null : new Decimal(i.paybackInterpolado).toFixed(2), "quantidade", "estimativa"),
    ev(`${prefixo}.vpl`, `${nome}: VPL à TMA informada`, i.vpl, "moeda", "estimativa"),
    ev(`${prefixo}.taxa`, `${nome}: TMA por período usada no VPL`, i.taxaPeriodo, "percentual", "premissa"),
    ev(`${prefixo}.tir`, `${nome}: TIR ${periodicidade}`, i.tir, "percentual", "estimativa"),
    ev(`${prefixo}.tirAnual`, `${nome}: TIR anual equivalente (composta; complementar, equivalência matemática e não previsão de retorno anual)`, i.tirAnualEquivalente, "percentual", "estimativa"),
  ];
  if (i.paybackDescontadoPeriodo !== null) lista.push(ev(`${prefixo}.paybackDescontado`, `${nome}: Payback descontado (${per})`, i.paybackDescontadoPeriodo, "quantidade", "estimativa"));
  return lista;
}

export function contextoInvestimentos(a: AnaliseInvestimentos): ContextoIA {
  const s = a.selecionado;
  if (!s) throw new Error("Nenhum investimento cadastrado");
  const e: Evidencia[] = [
    ev("investimento.horizonte", `${s.codigo}: horizonte (${s.periodicidade === "mensal" ? "meses" : "anos"})`, s.horizonte, "quantidade", "premissa"),
    ...evidenciasInvestimento("investimento", s.codigo, s.indicadores, s.periodicidade),
  ];
  s.indicadores.fluxos.forEach((f, n) => e.push(ev(`investimento.fluxo.${n}`, `${s.codigo}: fluxo incremental do período ${n}${n === 0 ? " (investimento)" : ""}`, f, "moeda", "estimativa")));
  const parametros = [
    { rotulo: "Investimento", valor: `${s.codigo} · ${s.nome} (${s.categoriaRotulo})` },
    { rotulo: "Periodicidade dos fluxos", valor: s.periodicidade },
    { rotulo: "TMA informada", valor: s.tmaInformada === null ? "não informada (VPL não calculado)" : `${formatarPercentual(s.tmaInformada)} ${s.tmaPeriodicidade === "mensal" ? "ao mês" : "ao ano"}` },
  ];
  const alertas = [...s.indicadores.erros, ...s.indicadores.avisos];
  if (s.indicadores.paybackMensagem) alertas.push(s.indicadores.paybackMensagem);
  if (s.indicadores.tirSituacao !== "unica") alertas.push(`TIR: ${s.indicadores.tirMensagem}`);
  const hipoteses = [...s.indicadores.premissas, ...(s.premissasProjeto ? [`Premissas do projeto: ${s.premissasProjeto}`] : [])];
  if (a.simulacao) {
    parametros.push({ rotulo: "Simulação", valor: a.simulacao.premissas.join(" ") });
    e.push(...evidenciasInvestimento("simulacao", `${s.codigo} simulado`, a.simulacao.indicadores, s.periodicidade));
    alertas.push(...a.simulacao.erros);
  }
  if (a.comparacao) {
    for (const p of a.comparacao.projetos) {
      if (p.id === s.id) continue;
      e.push(ev(`comparacao.${p.codigo}.horizonte`, `${p.codigo}: horizonte (${p.periodicidade === "mensal" ? "meses" : "anos"})`, p.horizonte, "quantidade", "premissa"));
      e.push(...evidenciasInvestimento(`comparacao.${p.codigo}`, p.codigo, p.indicadores, p.periodicidade));
    }
    alertas.push(...a.comparacao.avisos);
    parametros.push({ rotulo: "Comparação", valor: a.comparacao.projetos.map((p) => p.codigo).join(", ") });
  }
  return {
    tipo: "investimentos",
    titulo: `Investimento ${s.codigo}${a.comparacao ? " (com comparação)" : ""}`,
    versaoMotor: `Investimentos ${a.versao}`,
    parametros,
    evidencias: e,
    produtos: [],
    alertas: [...new Set(alertas)],
    pendencias: s.status === "pendente" ? ["Premissas do investimento pendentes de confirmação"] : [],
    hipoteses,
    limitacoes: [
      "Fluxos de caixa incrementais projetados pelo gestor; o resultado operacional da DRE não é usado como fluxo.",
      "Sem análise probabilística: a sensibilidade é determinística.",
      "Não inclui investimentos financeiros, compra de ativos nem integração bancária.",
    ],
    avisos: AVISOS_FASE11,
  };
}
