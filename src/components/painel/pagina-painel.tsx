import Link from "next/link";
import { type DestinoAnalise, hrefAnalise } from "@/modules/analise/contexto-navegacao";
import type { ReactNode } from "react";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { CabecalhoPagina } from "@/components/app/pagina";
import { Aviso, Nota, TOM_CLASSIFICACAO } from "@/components/analise/blocos";
import { AUSENTE, ROTULO_BASE, dataBR, moeda, percentual } from "@/components/analise/formato";
import { Botao } from "@/components/ui/botao";
import { Rotulo, Selecao, Entrada } from "@/components/ui/campo";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import { CATEGORIAS, type DashboardConsolidado, type FiltrosPainel, ORDENS, type OpcoesFiltro, type PremissaTexto } from "@/modules/analise/painel";
import type { OrdemRanking } from "@/modules/pricing-engine";
import { type FaixaMargem, GraficoDescontos, GraficoDistribuicao, GraficoMargens, GraficoPrecos } from "./graficos";

function faixaMargem(x: DashboardConsolidado["produtos"][number]): FaixaMargem {
  if (x.classificacao === "atinge_meta") return "meta";
  return x.sinalContribuicao ?? "nula";
}

function Premissa({ rotulo, d, formato }: { rotulo: string; d: PremissaTexto; formato: (v: string) => string }) {
  return (
    <div className="min-w-36">
      <p className="text-xs text-suave">{rotulo}</p>
      <p className="mt-0.5 font-semibold tabular-nums">{d.valor === null ? "Pendente" : formato(d.valor)}</p>
      <SeloQualidade status={d.status} />
      {d.valor === null && d.motivo ? <p className="mt-1 text-xs text-negativo">{d.motivo}</p> : null}
    </div>
  );
}

/** Faixa compacta com as premissas vigentes na data de referência (não mistura com parâmetros atuais). */
export function FaixaPremissas({ p }: { p: DashboardConsolidado }) {
  const r = p.premissas;
  return (
    <Card className="px-5 py-4">
      <section aria-label="Premissas financeiras">
        <p className="text-xs font-medium text-suave">Premissas financeiras vigentes em {dataBR(r.dataReferencia)}</p>
        <div className="mt-2 flex flex-wrap gap-x-8 gap-y-3">
          <Premissa rotulo="Despesas fixas atribuídas às baterias (mês)" d={r.despesasFixas} formato={(v) => moeda(v)} />
          <Premissa rotulo="Faturamento previsto (mês)" d={r.faturamentoPrevisto} formato={(v) => moeda(v)} />
          <Premissa rotulo="Rateio estimado das despesas fixas" d={r.rateioDespesasFixas} formato={(v) => percentual(v)} />
          <Premissa rotulo="Margem operacional desejada" d={r.margemOperacionalDesejada} formato={(v) => percentual(v)} />
        </div>
      </section>
    </Card>
  );
}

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
    ...mudancas,
  };
  for (const [k, v] of Object.entries(atual)) if (v) q.set(k, v);
  return `/?${q.toString()}`;
}

function hrefPrecificacao(p: DashboardConsolidado, produtoId: string, destino: DestinoAnalise = "precificacao") {
  return hrefAnalise(destino, { produtoId, data: p.contexto.dataReferencia, base: p.contexto.baseCusto, condicao: p.contexto.modalidade.codigo });
}

function Cartao({ titulo, valor, detalhe, ajuda, tom }: { titulo: string; valor: string; detalhe?: ReactNode; ajuda: string; tom?: "atencao" | "negativo" }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <p className="text-xs font-medium text-suave">{titulo}</p>
      <p className={cn("text-2xl font-semibold tabular-nums tracking-tight", tom === "atencao" && "text-atencao", tom === "negativo" && "text-negativo")}>{valor}</p>
      {detalhe ? <div className="text-xs font-medium text-texto">{detalhe}</div> : null}
      <p className="text-xs text-suave">{ajuda}</p>
    </Card>
  );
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
  return (
    <Card className="mb-4 p-4">
      <form method="get" action="/" aria-label="Filtros do dashboard" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <Rotulo htmlFor="painel-data">Data de referência</Rotulo>
          <Entrada id="painel-data" name="data" type="date" defaultValue={f.data} />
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
        <div className="flex items-end">
          <Botao type="submit" className="w-full">Aplicar filtros</Botao>
        </div>
      </form>
    </Card>
  );
}

const TOM_ALERTA = { critica: "negativo", alta: "negativo", media: "atencao", informativa: "neutro" } as const;

export function ConteudoPainel({ p, analista, tecnico = false }: { p: DashboardConsolidado; analista?: ReactNode; tecnico?: boolean }) {
  const i = p.indicadores;
  const calculaveis = p.produtos.filter((x) => x.precoAtual !== null && x.precoAlvo !== null);
  const insuficientes = p.produtos.filter((x) => x.precoAtual === null || x.precoAlvo === null);
  const comMargem = p.produtos.filter((x) => x.margemContribuicaoPercentual !== null);
  const ctx = p.contexto;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <FaixaPremissas p={p} />
      <p className="text-sm text-suave" aria-label="Contexto da análise">
        Referência <strong className="text-texto">{dataBR(ctx.dataReferencia)}</strong> · Modalidade <strong className="text-texto">{ctx.modalidade.nome}</strong>
        {ctx.modalidade.ehReferencia ? " (referência das metas)" : ""} · <strong className="text-texto">{ROTULO_BASE[ctx.baseCusto]}</strong>
        {ctx.categoria ? <> · Categoria <strong className="text-texto">{CATEGORIAS[ctx.categoria]}</strong></> : null}
        {ctx.fornecedor ? <> · Fornecedor <strong className="text-texto">{ctx.fornecedor.nome}</strong></> : null}
      </p>

      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Cartao titulo="Produtos ativos" valor={String(i.produtosAtivos)} ajuda="Baterias ativas que atendem aos filtros." />
        <Cartao titulo="Produtos com dados financeiros pendentes" valor={String(i.produtosComPendencias)} tom={i.produtosComPendencias ? "atencao" : undefined} ajuda="Falta algum dado de que os indicadores dependem. Nada é tratado como zero." />
        <Cartao
          titulo="Produtos abaixo do equilíbrio operacional estimado"
          valor={String(i.abaixoEquilibrio.quantidade)}
          tom={i.abaixoEquilibrio.quantidade ? "negativo" : undefined}
          detalhe={`de ${i.abaixoEquilibrio.avaliados} avaliados`}
          ajuda="Preço atual com resultado operacional estimado negativo: não cobre o rateio estimado das despesas fixas."
        />
        <Cartao
          titulo="Produtos abaixo do preço-alvo"
          valor={String(i.abaixoAlvo.quantidade)}
          tom={i.abaixoAlvo.quantidade ? "atencao" : undefined}
          detalhe={`de ${i.abaixoAlvo.avaliados} avaliados`}
          ajuda="Preço atual menor que o preço-alvo da meta de rentabilidade."
        />
        <Cartao
          titulo="Margem de contribuição média simulada"
          valor={percentual(i.margemContribuicaoMedia.valor)}
          detalhe={<span className="flex flex-wrap items-center gap-1.5">Média simples de {i.margemContribuicaoMedia.considerados} produto(s){i.margemContribuicaoMedia.qualidade ? <SeloQualidade status={i.margemContribuicaoMedia.qualidade.status} /> : null}</span>}
          ajuda="Média aritmética simples das margens % no preço de tabela. Não é ponderada por vendas."
        />
        <Cartao
          titulo="Reajuste médio necessário (abaixo do preço-alvo)"
          valor={percentual(i.reajusteMedio.valor)}
          detalhe={<span className="flex flex-wrap items-center gap-1.5">Média simples de {i.reajusteMedio.considerados} produto(s){i.reajusteMedio.qualidade ? <SeloQualidade status={i.reajusteMedio.qualidade.status} /> : null}</span>}
          ajuda="Média de (preço-alvo − preço atual) ÷ preço atual, só entre os produtos abaixo do alvo com dados suficientes."
        />
      </section>
      <Nota>Os cards não são categorias exclusivas: um produto abaixo do equilíbrio operacional também está abaixo do preço-alvo. Produtos sem o indicador calculável ficam fora das médias e são contados à parte.</Nota>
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

        <CartaoGrafico
          titulo="Distribuição da situação financeira"
          descricao="Cada bateria aparece em uma única situação (a mais grave), no preço de tabela."
          tabela={<TabelaSimples legenda="Distribuição da situação financeira" cabecalho={["Situação", "Baterias"]} linhas={p.distribuicao.map((d) => [d.titulo, d.quantidade])} />}
        >
          <GraficoDistribuicao dados={p.distribuicao.map((d) => ({ titulo: d.classificacao === "abaixo_meta" ? "Abaixo da meta (acima do equilíbrio)" : d.classificacao === "contribuicao_insuficiente" ? "Abaixo do equilíbrio operacional estimado" : d.titulo, quantidade: d.quantidade }))} />
        </CartaoGrafico>
      </div>

      <Ranking p={p} />
      <CentralRiscos p={p} />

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

function Ranking({ p }: { p: DashboardConsolidado }) {
  return (
    <Card>
      <CabecalhoCard titulo="Ranking de atenção financeira" descricao="Nenhum preço é alterado aqui. Abra a precificação de cada bateria para analisar." />
      <nav aria-label="Ordenação do ranking" className="flex flex-wrap gap-2 px-5 pt-3">
        {(Object.keys(ORDENS) as OrdemRanking[]).map((o) => (
          <Link
            key={o}
            href={hrefCom(p, { ordem: o })}
            aria-current={p.ranking.ordem === o ? "true" : undefined}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium", p.ranking.ordem === o ? "border-primaria bg-primaria-clara text-primaria-escura" : "border-borda text-suave hover:border-primaria/40")}
          >
            {ORDENS[o]}
          </Link>
        ))}
      </nav>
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
            {p.produtos.map((x) => (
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
                <td className="py-2 pr-3"><SeloQualidade status={x.qualidade.status} /></td>
                <td className="py-2 whitespace-nowrap">
                  <Link href={hrefPrecificacao(p, x.id, "simulador")} title={`Abrir ${x.codigo} no Simulador financeiro`} className="text-primaria underline-offset-2 hover:underline">
                    Simular
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.produtos.length === 0 ? <p className="py-4 text-sm text-suave">Nenhuma bateria ativa com esses filtros.</p> : null}
      </div>
    </Card>
  );
}

function CentralRiscos({ p }: { p: DashboardConsolidado }) {
  return (
    <Card>
      <CabecalhoCard titulo="Central de riscos e oportunidades" descricao="Alertas determinísticos, gerados por regras sobre os resultados do motor. Cada bateria aparece só no alerta da sua situação mais grave." />
      <div className="space-y-3 px-5 py-4">
        {p.alertas.length === 0 ? <Aviso tom="positivo" titulo="Nenhum alerta para estes filtros" papel="note" /> : null}
        {p.alertas.map((a) => {
          return (
            <Aviso key={a.tipo + a.titulo} tom={TOM_ALERTA[a.gravidade as keyof typeof TOM_ALERTA]} titulo={`${a.titulo}${a.produtos.length ? ` (${a.produtos.length})` : ""}`} papel="note">
              {a.descricao}
              {a.produtos.length ? <> Baterias: <strong>{a.produtos.join(", ")}</strong>.</> : null}
            </Aviso>
          );
        })}
      </div>
    </Card>
  );
}

export function CabecalhoPainel() {
  return (
    <CabecalhoPagina
      titulo="Dashboard de inteligência financeira"
      grupo="Visão gerencial"
      descricao="Riscos financeiros, baterias abaixo das metas e informações a levantar. Todos os números são simulações do motor financeiro com os parâmetros cadastrados: não são faturamento, lucro nem resultado realizado."
      acoes={<AvisoFicticio />}
    />
  );
}
