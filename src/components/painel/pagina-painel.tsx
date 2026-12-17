import Link from "next/link";
import { EntradaData } from "@/components/ui/entrada-data";
import { type DestinoAnalise, hrefAnalise } from "@/modules/analise/contexto-navegacao";
import type { ReactNode } from "react";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { CabecalhoPagina } from "@/components/app/pagina";
import { Aviso, AvisoExpansivel, Nota, TOM_CLASSIFICACAO } from "@/components/analise/blocos";
import { AUSENTE, ROTULO_BASE, dataBR, moeda, percentual } from "@/components/analise/formato";
import { Botao } from "@/components/ui/botao";
import { Rotulo, Selecao } from "@/components/ui/campo";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import { CATEGORIAS, type DashboardConsolidado, type FiltrosPainel, ORDENS, type OpcoesFiltro, type PremissaTexto } from "@/modules/analise/painel";
import type { OrdemRanking } from "@/modules/pricing-engine";
import { type FaixaMargem, GraficoDescontos, GraficoMargens, GraficoPrecos } from "./graficos";
import { Kpi } from "@/components/ui/kpi";
import { BarraContexto } from "@/components/ui/barra-contexto";
import { FILTROS_RANKING, filtrarRanking, qualidadePredominante } from "@/modules/analise/painel-navegacao";
import { CLASSIFICACOES, type ClassificacaoPreco } from "@/modules/pricing-engine";

function faixaMargem(x: DashboardConsolidado["produtos"][number]): FaixaMargem {
  if (x.classificacao === "atinge_meta") return "meta";
  return x.sinalContribuicao ?? "nula";
}

function Premissa({ rotulo, d, formato, predominante }: { rotulo: string; d: PremissaTexto; formato: (v: string) => string; predominante: string | null }) {
  return (
    <div className="min-w-36">
      <p className="text-xs text-suave">{rotulo}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{d.valor === null ? "Pendente" : formato(d.valor)}</p>
      {d.status === predominante ? <span className="sr-only">Qualidade: {ROTULO_QUALIDADE[d.status] ?? d.status}</span> : <SeloQualidade status={d.status} />}
      {d.valor === null && d.motivo ? <p className="mt-1 text-xs text-negativo">{d.motivo}</p> : null}
    </div>
  );
}

/** Faixa compacta com as premissas vigentes na data de referência (não mistura com parâmetros atuais). */
export function FaixaPremissas({ p }: { p: DashboardConsolidado }) {
  const r = p.premissas;
  const predominante = qualidadePredominante([r.despesasFixas, r.faturamentoPrevisto, r.rateioDespesasFixas, r.margemOperacionalDesejada].map((d) => d.status));
  return (
    <Card className="px-5 py-4">
      <section aria-label="Premissas financeiras">
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-suave">
          Premissas financeiras vigentes em {dataBR(r.dataReferencia)}
          {predominante ? <>· qualidade <SeloQualidade status={predominante} /> (exceto onde indicado)</> : null}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-8 gap-y-3">
          <Premissa rotulo="Despesas fixas atribuídas às baterias (mês)" d={r.despesasFixas} predominante={predominante} formato={(v) => moeda(v)} />
          <Premissa rotulo="Faturamento previsto (mês)" d={r.faturamentoPrevisto} predominante={predominante} formato={(v) => moeda(v)} />
          <Premissa rotulo="Rateio estimado das despesas fixas" d={r.rateioDespesasFixas} predominante={predominante} formato={(v) => percentual(v)} />
          <Premissa rotulo="Margem operacional desejada" d={r.margemOperacionalDesejada} predominante={predominante} formato={(v) => percentual(v)} />
        </div>
      </section>
    </Card>
  );
}

const ROTULO_QUALIDADE: Record<string, string> = { confirmada: "Confirmada", estimada: "Estimada", ficticia: "Fictícia", pendente: "Pendente" };
const SELO_TOM = { positivo: "verde", atencao: "ambar", negativo: "vermelho", neutro: "neutro" } as const;
const ROTULO_DESCONTO: Record<string, string> = { "0": "Sem desconto", "0.07": "Desconto de 7%", "0.10": "Desconto de 10%" };

function hrefCom(p: DashboardConsolidado, mudancas: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  const atual: Record<string, string | undefined> = {
    data: p.contexto.dataReferencia,
    condicao: p.contexto.modalidade.codigo,
    base: p.contexto.baseCusto,
    categoria: p.contexto.categoria ?? undefined,
    fornecedor: p.contexto.fornecedor?.id,
    ordem: p.ranking.ordem,
    aba: "custos",
    ...mudancas,
  };
  for (const [k, v] of Object.entries(atual)) if (v) q.set(k, v);
  return `/?${q.toString()}`;
}

function hrefPrecificacao(p: DashboardConsolidado, produtoId: string, destino: DestinoAnalise = "precificacao") {
  return hrefAnalise(destino, { produtoId, data: p.contexto.dataReferencia, base: p.contexto.baseCusto, condicao: p.contexto.modalidade.codigo });
}

function CartaoGrafico({ titulo, descricao, children, tabela }: { titulo: string; descricao: string; children: ReactNode; tabela: ReactNode }) {
  return (
    <Card>
      <CabecalhoCard titulo={titulo} descricao={descricao} />
      <div className="px-3 py-3">{children}</div>
      <details className="border-t border-borda">
        <summary className="cursor-pointer px-5 py-2 text-xs font-medium text-suave">Ver os dados em tabela</summary>
        <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 pb-3">{tabela}</div>
      </details>
    </Card>
  );
}

function TabelaSimples({ legenda, cabecalho, linhas }: { legenda: string; cabecalho: string[]; linhas: Array<Array<string | number>> }) {
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">{legenda}</caption>
      <thead className="text-left text-suave">
        <tr>{cabecalho.map((c, i) => <th key={c} scope="col" className={cn("py-1 font-medium", i > 0 && "text-right")}>{c}</th>)}</tr>
      </thead>
      <tbody className="tabular-nums">
        {linhas.map((l) => (
          <tr key={String(l[0])} className="border-t border-borda/60">
            {l.map((c, i) => (i === 0 ? <th key={i} scope="row" className="py-1 text-left font-normal">{c}</th> : <td key={i} className="py-1 text-right">{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FiltrosDashboard({ f, p, opcoes }: { f: FiltrosPainel; p: DashboardConsolidado; opcoes: OpcoesFiltro }) {
  const ctx = p.contexto;
  const itens = [
    { nome: "Referência", valor: dataBR(ctx.dataReferencia) },
    { nome: "Modalidade", valor: `${ctx.modalidade.nome}${ctx.modalidade.ehReferencia ? " (referência das metas)" : ""}` },
    { nome: "Base", valor: ROTULO_BASE[ctx.baseCusto] },
    { nome: "Categoria", valor: ctx.categoria ? CATEGORIAS[ctx.categoria] : "Todas" },
    { nome: "Fornecedor", valor: ctx.fornecedor?.nome ?? "Todos" },
  ];
  return (
    <BarraContexto rotulo="Contexto da análise" itens={itens} aberta={f.erros.length > 0}>
      <form method="get" action="/" aria-label="Filtros do dashboard" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <Rotulo htmlFor="painel-data">Data de referência</Rotulo>
          <EntradaData id="painel-data" name="data" defaultValue={f.data} />
        </div>
        <div>
          <Rotulo htmlFor="painel-condicao">Modalidade de recebimento</Rotulo>
          <Selecao id="painel-condicao" name="condicao" defaultValue={p.contexto.modalidade.codigo}>
            {opcoes.condicoes.map((c) => (
              <option key={c.codigo} value={c.codigo}>{c.nome}{c.codigo === p.contexto.modalidadeReferencia ? " (referência)" : ""}</option>
            ))}
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="painel-base">Base de custo</Rotulo>
          <Selecao id="painel-base" name="base" defaultValue={p.contexto.baseCusto}>
            <option value="aquisicao">Custo de aquisição</option>
            <option value="reposicao">Custo de reposição</option>
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="painel-categoria">Categoria</Rotulo>
          <Selecao id="painel-categoria" name="categoria" defaultValue={f.categoria ?? ""}>
            <option value="">Todas</option>
            {Object.entries(CATEGORIAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="painel-fornecedor">Fornecedor</Rotulo>
          <Selecao id="painel-fornecedor" name="fornecedor" defaultValue={f.fornecedor ?? ""}>
            <option value="">Todos</option>
            {opcoes.fornecedores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </Selecao>
        </div>
        <input type="hidden" name="ordem" value={f.ordem} />
        <input type="hidden" name="aba" value="custos" />
        <div className="flex items-end">
          <Botao type="submit" className="w-full">Aplicar filtros</Botao>
        </div>
      </form>
    </BarraContexto>
  );
}

const TOM_ALERTA = { critica: "negativo", alta: "negativo", media: "atencao", informativa: "neutro" } as const;

export function ConteudoPainel({ p, analista, tecnico = false, filtro }: { p: DashboardConsolidado; analista?: ReactNode; tecnico?: boolean; filtro?: string }) {
  const i = p.indicadores;
  const calculaveis = p.produtos.filter((x) => x.precoAtual !== null && x.precoAlvo !== null);
  const insuficientes = p.produtos.filter((x) => x.precoAtual === null || x.precoAlvo === null);
  const comMargem = p.produtos.filter((x) => x.margemContribuicaoPercentual !== null);
  const ver = (f: string) => `${hrefCom(p, { filtro: f })}#ranking`;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <FaixaPremissas p={p} />

      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi titulo="Produtos ativos" valor={String(i.produtosAtivos)} ajuda="Baterias ativas que atendem aos filtros." href={ver("")} acao="Ver todas no ranking" />
        <Kpi
          titulo="Produtos com dados financeiros pendentes"
          valor={String(i.produtosComPendencias)}
          tom={i.produtosComPendencias ? "atencao" : undefined}
          ajuda="Falta algum dado de que os indicadores dependem. Nada é tratado como zero."
          href={i.produtosComPendencias ? ver("pendentes") : undefined}
          acao="Ver baterias com pendências"
        />
        <Kpi
          titulo="Produtos abaixo do equilíbrio operacional estimado"
          valor={String(i.abaixoEquilibrio.quantidade)}
          tom={i.abaixoEquilibrio.quantidade ? "negativo" : undefined}
          detalhe={`de ${i.abaixoEquilibrio.avaliados} avaliados`}
          ajuda="Preço atual com resultado operacional estimado negativo: não cobre o rateio estimado das despesas fixas."
          href={i.abaixoEquilibrio.quantidade ? ver("abaixo_equilibrio") : undefined}
          acao="Ver essas baterias"
        />
        <Kpi
          titulo="Produtos abaixo do preço-alvo"
          valor={String(i.abaixoAlvo.quantidade)}
          tom={i.abaixoAlvo.quantidade ? "atencao" : undefined}
          detalhe={`de ${i.abaixoAlvo.avaliados} avaliados`}
          ajuda="Preço atual menor que o preço-alvo da meta. Inclui as baterias abaixo do equilíbrio: não é uma categoria exclusiva."
          href={i.abaixoAlvo.quantidade ? ver("abaixo_alvo") : undefined}
          acao="Ver essas baterias"
        />
        <Kpi
          titulo="Margem de contribuição média simulada"
          valor={percentual(i.margemContribuicaoMedia.valor)}
          detalhe={<span className="flex flex-wrap items-center gap-1.5">Média simples de {i.margemContribuicaoMedia.considerados} produto(s){i.margemContribuicaoMedia.qualidade ? <SeloQualidade status={i.margemContribuicaoMedia.qualidade.status} /> : null}</span>}
          ajuda="Média aritmética simples das margens % no preço de tabela. Não é ponderada por vendas nem é a margem consolidada da empresa."
          href={ver("margem")}
          acao="Ver as margens por bateria"
        />
        <Kpi
          titulo="Reajuste médio necessário (abaixo do preço-alvo)"
          valor={percentual(i.reajusteMedio.valor)}
          detalhe={<span className="flex flex-wrap items-center gap-1.5">Média simples de {i.reajusteMedio.considerados} produto(s){i.reajusteMedio.qualidade ? <SeloQualidade status={i.reajusteMedio.qualidade.status} /> : null}</span>}
          ajuda="Média de (preço-alvo − preço atual) ÷ preço atual, só entre os produtos abaixo do alvo com dados suficientes."
          href={i.abaixoAlvo.quantidade ? ver("abaixo_alvo") : undefined}
          acao="Ver os reajustes por bateria"
        />
      </section>
      <Nota>Os cards não são categorias exclusivas: um produto abaixo do equilíbrio operacional também está abaixo do preço-alvo. Produtos sem o indicador calculável ficam fora das médias e são contados à parte. As situações exclusivas estão na Central de riscos e oportunidades, logo abaixo.</Nota>

      <CentralRiscos p={p} />
      {analista}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CartaoGrafico
          titulo="Preço atual × preço-alvo"
          descricao="Por bateria, na modalidade e base de custo selecionadas."
          tabela={<TabelaSimples legenda="Preço atual e preço-alvo por bateria" cabecalho={["Bateria", "Preço atual", "Preço-alvo", "Reajuste"]} linhas={calculaveis.map((x) => [x.codigo, moeda(x.precoAtual), moeda(x.precoAlvo), percentual(x.reajusteNecessario)])} />}
        >
          {calculaveis.length ? (
            <GraficoPrecos dados={calculaveis.map((x) => ({ codigo: x.codigo, atual: x.precoAtual!, alvo: x.precoAlvo!, atualTexto: moeda(x.precoAtual), alvoTexto: moeda(x.precoAlvo), reajusteTexto: percentual(x.reajusteNecessario) }))} />
          ) : <p className="px-2 py-6 text-sm text-suave">Nenhuma bateria com preço atual e preço-alvo calculáveis.</p>}
          {insuficientes.length ? (
            <p className="px-2 pt-2 text-xs text-atencao">Dados insuficientes (fora do gráfico): {insuficientes.map((x) => x.codigo).join(", ")}.</p>
          ) : null}
        </CartaoGrafico>

        <CartaoGrafico
          titulo="Margem de contribuição por produto"
          descricao="Margem % simulada no preço de tabela. Contribuição positiva não é lucro: só fica verde a bateria que atinge a meta."
          tabela={<TabelaSimples legenda="Margem de contribuição por bateria" cabecalho={["Bateria", "Margem (R$)", "Margem (%)", "Contribuição"]} linhas={comMargem.map((x) => [x.codigo, moeda(x.margemContribuicao), percentual(x.margemContribuicaoPercentual), x.sinalContribuicao ?? AUSENTE])} />}
        >
          {comMargem.length ? (
            <GraficoMargens dados={comMargem.filter((x) => x.sinalContribuicao !== null).map((x) => ({ codigo: x.codigo, margem: x.margemContribuicaoPercentual!, margemTexto: percentual(x.margemContribuicaoPercentual), faixa: faixaMargem(x) }))} />
          ) : <p className="px-2 py-6 text-sm text-suave">Nenhuma margem calculável.</p>}
          {p.produtos.length > comMargem.length ? (
            <p className="px-2 pt-2 text-xs text-atencao">Sem margem calculável: {p.produtos.filter((x) => x.margemContribuicaoPercentual === null).map((x) => x.codigo).join(", ")}.</p>
          ) : null}
        </CartaoGrafico>

        <CartaoGrafico
          titulo="Impacto dos descontos"
          descricao={`Margem de contribuição média simples do mesmo conjunto de ${p.descontos.considerados} produto(s) em cada desconto, na mesma modalidade e base de custo. Simulação por unidade: não é perda realizada.`}
          tabela={<TabelaSimples legenda="Margem média por desconto" cabecalho={["Cenário", "Margem de contribuição média"]} linhas={p.descontos.cenarios.map((c) => [ROTULO_DESCONTO[c.desconto] ?? c.desconto, percentual(c.margemContribuicaoMedia)])} />}
        >
          {p.descontos.considerados ? (
            <GraficoDescontos dados={p.descontos.cenarios.map((c) => ({ rotulo: ROTULO_DESCONTO[c.desconto] ?? c.desconto, margem: c.margemContribuicaoMedia!, margemTexto: percentual(c.margemContribuicaoMedia) }))} />
          ) : <p className="px-2 py-6 text-sm text-suave">Nenhum produto elegível.</p>}
          {p.descontos.excluidos ? <p className="px-2 pt-2 text-xs text-suave">{p.descontos.excluidos} produto(s) fora do conjunto por falta de dados.</p> : null}
        </CartaoGrafico>
      </div>

      <Ranking p={p} filtro={filtro} />

      {tecnico ? (
      <Card>
        <details>
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold">Detalhes técnicos (administrador)</summary>
          <div className="border-t border-borda px-5 py-4">
            <p className="mb-2 text-xs text-suave">Motor financeiro v{p.versaoMotor}. Dados já calculados pelo motor que servem de base ao Analista IA. A IA só interpreta estes números: não recalcula nem altera nada, e só é chamada quando alguém pede uma análise.</p>
            <pre className="max-h-96 overflow-auto rounded-md bg-fundo p-3 text-xs">{JSON.stringify(p, null, 2)}</pre>
          </div>
        </details>
      </Card>
      ) : null}
    </div>
  );
}

function Ranking({ p, filtro }: { p: DashboardConsolidado; filtro?: string }) {
  const linhas = filtrarRanking(p.produtos, filtro);
  const f = filtro ? FILTROS_RANKING[filtro] : undefined;
  const situacao = filtro?.startsWith("situacao_") ? CLASSIFICACOES[filtro.slice(9) as ClassificacaoPreco]?.titulo : undefined;
  const predominante = qualidadePredominante(linhas.map((x) => x.qualidade.status));
  return (
    <Card id="ranking" className="scroll-mt-4">
      <CabecalhoCard titulo="Ranking de atenção financeira" descricao="Nenhum preço é alterado aqui. Abra a precificação de cada bateria para analisar." />
      {f ? (
        <div role="status" className="flex flex-wrap items-center gap-2 border-b border-borda bg-primaria-clara px-5 py-2 text-sm">
          <span>
            Mostrando <strong>{linhas.length}</strong> de {p.produtos.length} baterias{" "}
            {situacao ? <>na situação <strong>{situacao}</strong></> : <strong>{f.rotulo}</strong>}.
          </span>
          <Link href={`${hrefCom(p, { filtro: undefined })}#ranking`} className="font-medium text-primaria underline-offset-2 hover:underline">Mostrar todas</Link>
        </div>
      ) : null}
      <nav aria-label="Ordenação do ranking" className="flex flex-wrap gap-2 px-5 pt-3">
        {(Object.keys(ORDENS) as OrdemRanking[]).map((o) => (
          <Link
            key={o}
            href={`${hrefCom(p, { ordem: o, filtro })}#ranking`}
            aria-current={p.ranking.ordem === o ? "true" : undefined}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium", p.ranking.ordem === o ? "border-primaria bg-primaria-clara text-primaria-escura" : "border-borda text-suave hover:border-primaria/40")}
          >
            {ORDENS[o]}
          </Link>
        ))}
      </nav>
      {predominante ? (
        <p className="flex flex-wrap items-center gap-1.5 px-5 pt-3 text-xs text-suave">
          Qualidade predominante dos dados: <SeloQualidade status={predominante} />. A coluna Qualidade só mostra as linhas diferentes dessa.
        </p>
      ) : null}
      <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[1080px] text-sm">
          <caption className="sr-only">Ranking de atenção financeira</caption>
          <thead className="text-left text-xs text-suave">
            <tr>
              {["Código", "Produto", "Custo selecionado", "Preço atual", "Equilíbrio operacional estimado", "Preço-alvo", "Margem de contribuição", "Margem %", "Reajuste necessário", "Situação financeira", "Qualidade", "Ações"].map((c, n) => (
                <th key={c} scope="col" className={cn("py-1 pr-3 font-medium", n >= 2 && n <= 8 && "text-right")}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {linhas.map((x) => (
              <tr key={x.id} className="border-t border-borda/60 align-top">
                <th scope="row" className="py-2 pr-3 text-left font-medium whitespace-nowrap">
                  <Link href={hrefPrecificacao(p, x.id)} className="text-primaria underline-offset-2 hover:underline">{x.codigo}</Link>
                </th>
                <td className="py-2 pr-3">{x.nome}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(x.custo)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(x.precoAtual)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(x.equilibrioOperacional)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(x.precoAlvo)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(x.margemContribuicao)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{percentual(x.margemContribuicaoPercentual)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{x.abaixoAlvo ? percentual(x.reajusteNecessario) : x.reajusteNecessario === null ? AUSENTE : "Já atinge"}</td>
                <td className="py-2 pr-3"><Selo tom={SELO_TOM[TOM_CLASSIFICACAO[x.classificacao]]} quebrar>{x.classificacaoTitulo}</Selo></td>
                <td className="py-2 pr-3">
                  {x.qualidade.status === predominante ? <span className="sr-only">{ROTULO_QUALIDADE[x.qualidade.status] ?? x.qualidade.status}</span> : <SeloQualidade status={x.qualidade.status} />}
                </td>
                <td className="py-2 whitespace-nowrap">
                  <Link href={hrefPrecificacao(p, x.id, "simulador")} title={`Abrir ${x.codigo} no Simulador financeiro`} className="text-primaria underline-offset-2 hover:underline">
                    Simular
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {linhas.length === 0 ? <p className="py-4 text-sm text-suave">{p.produtos.length ? "Nenhuma bateria neste recorte." : "Nenhuma bateria ativa com esses filtros."}</p> : null}
      </div>
    </Card>
  );
}

/** Situações exclusivas, na ordem da mais grave. "Atinge a meta" sempre aparece, mesmo com 0. */
const SITUACOES_CENTRAL: Array<{ c: ClassificacaoPreco; titulo: string; tom: "negativo" | "atencao" | "positivo" | "neutro" }> = [
  { c: "contribuicao_negativa", titulo: "Contribuição negativa", tom: "negativo" },
  { c: "contribuicao_nula", titulo: "Contribuição nula", tom: "negativo" },
  { c: "contribuicao_insuficiente", titulo: "Abaixo do equilíbrio operacional estimado", tom: "negativo" },
  { c: "abaixo_meta", titulo: "Cobre o equilíbrio, mas não atinge a meta", tom: "atencao" },
  { c: "atinge_meta", titulo: "Atinge a meta", tom: "positivo" },
  { c: "dados_insuficientes", titulo: "Dados insuficientes para classificar", tom: "neutro" },
];

function CentralRiscos({ p }: { p: DashboardConsolidado }) {
  const parametros = p.alertas.filter((a) => a.tipo.startsWith("parametro_"));
  const situacoes = SITUACOES_CENTRAL.map((s) => ({ ...s, produtos: p.produtos.filter((x) => x.classificacao === s.c) })).filter(
    (s) => s.produtos.length > 0 || s.c === "atinge_meta",
  );
  const i = p.indicadores;
  return (
    <Card>
      <CabecalhoCard
        titulo="Central de riscos e oportunidades"
        descricao="Regras determinísticas sobre os resultados do motor, no preço de tabela. Cada bateria aparece em uma única situação, a mais grave."
      />
      <div className="space-y-4 px-5 py-4">
        {parametros.map((a) => (
          <Aviso key={a.titulo} tom={TOM_ALERTA[a.gravidade as keyof typeof TOM_ALERTA]} titulo={a.titulo} papel="note">{a.descricao}</Aviso>
        ))}
        <section aria-labelledby="situacoes-exclusivas">
          <h3 id="situacoes-exclusivas" className="mb-2 text-sm font-semibold">Situações exclusivas ({p.produtos.length} baterias)</h3>
          <ul className="grid gap-2 lg:grid-cols-2">
            {situacoes.map((s) => (
              <li key={s.c}>
                <AvisoExpansivel tom={s.tom} titulo={`${s.titulo} (${s.produtos.length})`}>
                  <p>{CLASSIFICACOES[s.c].explicacao}</p>
                  {s.produtos.length ? (
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>Baterias:</span>
                      {s.produtos.map((x) => (
                        <Link key={x.id} href={hrefPrecificacao(p, x.id)} className="font-semibold text-primaria underline underline-offset-2">{x.codigo}</Link>
                      ))}
                      <Link href={`${hrefCom(p, { filtro: `situacao_${s.c}` })}#ranking`} className="ml-auto font-medium text-primaria underline underline-offset-2">Ver no ranking</Link>
                    </p>
                  ) : null}
                </AvisoExpansivel>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="indicadores-sobrepostos">
          <h3 id="indicadores-sobrepostos" className="mb-2 text-sm font-semibold">Indicadores que se sobrepõem às situações</h3>
          <ul className="space-y-1 text-sm">
            <li>
              <strong>{i.abaixoAlvo.quantidade}</strong> abaixo do preço-alvo: inclui as baterias abaixo do equilíbrio e as que cobrem o equilíbrio sem atingir a meta.{" "}
              {i.abaixoAlvo.quantidade ? <Link href={`${hrefCom(p, { filtro: "abaixo_alvo" })}#ranking`} className="text-primaria underline underline-offset-2">Ver no ranking</Link> : null}
            </li>
            <li>
              <strong>{i.produtosComPendencias}</strong> com dados financeiros pendentes: podem estar em qualquer situação; nada foi tratado como zero.{" "}
              {i.produtosComPendencias ? <Link href={`${hrefCom(p, { filtro: "pendentes" })}#ranking`} className="text-primaria underline underline-offset-2">Ver no ranking</Link> : null}
            </li>
          </ul>
        </section>
      </div>
    </Card>
  );
}

export function CabecalhoPainel() {
  return (
    <CabecalhoPagina
      titulo="Dashboard de inteligência financeira"
      grupo="Visão gerencial"
      descricao="Visão executiva de uma projeção mensal e, em Custos e precificação, riscos por bateria e informações a levantar. Todos os números são projeções e simulações do motor financeiro com os parâmetros cadastrados: não são resultado realizado nem lucro."
      acoes={<AvisoFicticio />}
    />
  );
}
