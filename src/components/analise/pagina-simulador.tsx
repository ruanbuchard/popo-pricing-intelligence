import Link from "next/link";
import { CabecalhoPagina } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { type Busca, lerFiltros } from "@/modules/analise/parametros-url";
import { hrefAnalise, mensagemErroSegura, resolverProduto } from "@/modules/analise/contexto-navegacao";
import { Calculator } from "lucide-react";
import { type AnaliseProduto, type CenarioDesconto, analisarProduto, listarCondicoes, listarProdutos } from "@/modules/analise/precificacao";
import { hojeSP } from "@/modules/cadastros/formatar";
import { CLASSIFICACOES } from "@/modules/pricing-engine";
import { Aviso, CartaoIndicador, Linha, Nota, TOM_CLASSIFICACAO } from "./blocos";
import { FormularioFiltros } from "./filtros";
import { moeda, percentual } from "./formato";
import { MemoriaCalculo } from "./memoria";
import { PaginaVendedor } from "./pagina-vendedor";
import { TabelaModalidades } from "./tabela-modalidades";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { estadoIA } from "@/modules/ia/config";

export async function PaginaSimulador({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  const busca = await searchParams;
  // Seção 10: o Vendedor recebe outra tela, alimentada só pela projeção comercial.
  if (!podeVerFinanceiro(usuario.papel)) return <PaginaVendedor busca={busca} />;

  const filtros = lerFiltros(busca, hojeSP());
  const client = await createSupabaseServerClient();
  const [produtos, condicoes] = await Promise.all([listarProdutos(client), listarCondicoes(client, filtros.data)]);
  const { produtoId, aviso: avisoProduto } = resolverProduto(filtros.produtoInformado, filtros.produtoId, produtos);
  let a: AnaliseProduto | null = null;
  let erro: string | null = null;
  if (produtoId) {
    try {
      a = await analisarProduto(client, {
        produtoId, data: filtros.data, base: filtros.base, condicao: filtros.condicao,
        desconto: filtros.desconto, precoNegociado: filtros.precoNegociado,
      });
    } catch (e) {
      erro = mensagemErroSegura("simulador", e);
    }
  }

  const atalho = (pct: string) => {
    const q = new URLSearchParams();
    if (produtoId) q.set("produto", produtoId);
    q.set("data", filtros.data);
    if (a) q.set("base", a.contexto.baseCusto);
    if (a) q.set("condicao", a.contexto.condicao);
    q.set("desconto", pct);
    return `/inteligencia/simulador?${q.toString()}`;
  };

  return (
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="Simulador financeiro"
        descricao="Simule preços, descontos e modalidades de recebimento e veja o efeito na margem de contribuição, no resultado operacional estimado e no volume necessário. O preço cadastrado nunca é alterado."
        acoes={<AvisoFicticio />}
      />
      {produtos.length > 0 ? (
        <FormularioFiltros
          acao="/inteligencia/simulador"
          produtos={produtos}
          condicoes={condicoes}
          filtros={filtros}
          produtoId={produtoId ?? ""}
          base={a?.contexto.baseCusto ?? filtros.base ?? "aquisicao"}
          condicao={a?.contexto.condicao ?? filtros.condicao ?? ""}
          simulador
        />
      ) : (
        <Aviso tom="neutro" titulo="Nenhuma bateria cadastrada">Cadastre baterias em Produtos e custos › Baterias.</Aviso>
      )}
      {avisoProduto ? <div className="mb-4"><Aviso tom={avisoProduto.tom} titulo={avisoProduto.titulo}>{avisoProduto.texto}</Aviso></div> : null}
      {produtoId ? (
      <nav aria-label="Atalhos de desconto" className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-sm text-suave">Atalhos:</span>
        {[["0", "Sem desconto"], ["7", "7%"], ["10", "10%"]].map(([pct, rot]) => (
          <Link key={pct} href={atalho(pct!)} className={classesBotao("secundario", "sm")}>
            {rot}
          </Link>
        ))}
        <span className="text-xs text-suave">Para outro valor, digite o desconto ou o preço simulado acima.</span>
        {a ? (
          <Link
            href={hrefAnalise("precificacao", { produtoId: a.produto.id, data: a.contexto.dataReferencia, base: a.contexto.baseCusto, condicao: a.contexto.condicao })}
            className={cn(classesBotao("secundario", "sm"), "sm:ml-auto")}
          >
            <Calculator className="size-4" aria-hidden />
            Ver precificação de {a.produto.codigo}
          </Link>
        ) : null}
      </nav>
      ) : null}
      {filtros.erros.map((e) => (
        <div key={e} className="mb-4"><Aviso tom="atencao" titulo={e} papel="note" /></div>
      ))}
      {erro ? <Aviso tom="negativo" titulo="Não foi possível simular">{erro}</Aviso> : null}
      {a ? <Resultado a={a} /> : null}
      {a ? <SecaoIA a={a} desconto={filtros.descontoTexto} preco={filtros.precoNegociadoTexto} /> : null}
    </>
  );
}

function SecaoIA({ a, desconto, preco }: { a: AnaliseProduto; desconto: string; preco: string }) {
  const ia = estadoIA();
  const parametros: Record<string, string> = { produto: a.produto.id, data: a.contexto.dataReferencia, base: a.contexto.baseCusto, condicao: a.contexto.condicao };
  if (desconto) parametros.desconto = desconto;
  if (preco) parametros.preco = preco;
  return (
    <div className="mt-8">
      <AnaliseIA
        tipo="simulacao"
        rotulo="Interpretar esta simulação com IA"
        parametros={parametros}
        disponivel={ia.ativa}
        motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
      />
    </div>
  );
}

function Resultado({ a }: { a: AnaliseProduto }) {
  const s = a.simulacao;
  const c = s.principal;
  const cls = CLASSIFICACOES[c.classificacao];
  return (
    <div className="flex flex-col gap-6">
      {s.erroPrecoNegociado ? <Aviso tom="atencao" titulo="Preço negociado não usado">{s.erroPrecoNegociado} A simulação usa o desconto informado.</Aviso> : null}

      <section aria-label="Resultado da simulação" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoIndicador titulo="Preço simulado" valor={moeda(c.precoCobrado)} ajuda={`Tabela ${moeda(a.preco.precoTabela)} com ${percentual(c.descontoEfetivo)} de desconto efetivo.`} qualidade={c.qualidade.venda} />
        <CartaoIndicador
          titulo="Margem de contribuição"
          valor={moeda(c.margemContribuicao)}
          destaque={<p className="text-sm font-medium tabular-nums text-suave">{percentual(c.margemContribuicaoPercentual)} do preço</p>}
          ajuda="Sobra de cada venda depois do custo e das despesas variáveis."
          qualidade={c.qualidade.venda}
        />
        <CartaoIndicador titulo="Resultado operacional estimado" valor={moeda(c.resultadoOperacional)} ajuda="Contribuição menos o rateio estimado das despesas fixas. Estimativa: não é lucro líquido nem resultado contábil." qualidade={c.qualidade.operacional} />
        <CartaoIndicador
          titulo="Redução da contribuição"
          valor={moeda(c.reducaoMargem)}
          destaque={<p className="text-sm font-medium tabular-nums text-suave">{percentual(c.perdaMargem)} da margem de contribuição unitária (R$) sem desconto</p>}
          ajuda="Queda da margem de contribuição unitária em reais, comparada à venda pelo preço de tabela na mesma modalidade. É uma variação percentual, não em pontos percentuais."
          qualidade={c.qualidade.comparacaoTabela}
        />
      </section>

      <Aviso tom={TOM_CLASSIFICACAO[c.classificacao]} titulo={`Cenário simulado: ${cls.titulo}`}>
        {cls.explicacao} Margem de contribuição de {moeda(c.margemContribuicao)} e resultado operacional estimado de {moeda(c.resultadoOperacional)} por venda. Leitura de simulação com dados fictícios.
      </Aviso>

      <Card>
        <CabecalhoCard titulo="Detalhe da simulação" descricao={s.descontoOrigem === "preco_negociado" ? `Desconto calculado pelo motor a partir do preço simulado de ${moeda(s.precoNegociado)}.` : "Desconto informado sobre o preço de tabela."} />
        <dl className="grid gap-x-8 px-5 py-2 md:grid-cols-2">
          <Linha rotulo="Preço de tabela" valor={moeda(a.preco.precoTabela)} />
          <Linha rotulo="Desconto informado" valor={percentual(s.desconto)} />
          <Linha rotulo="Desconto em reais" valor={moeda(c.descontoReais)} />
          <Linha rotulo="Desconto efetivo (após arredondar ao centavo)" valor={percentual(c.descontoEfetivo)} />
          <Linha rotulo="Despesas variáveis da venda" ajuda="Tributos, despesas variáveis e taxa de recebimento" valor={moeda(c.despesasVariaveis)} />
          <Linha rotulo="Margem operacional estimada" valor={percentual(c.margemOperacional)} />
          <Linha rotulo="Redução da contribuição" ajuda="Em relação à venda sem desconto na condição de referência" valor={`${moeda(c.reducaoMargem)} (${percentual(c.perdaMargem)})`} forte />
          <Linha
            rotulo="Volume adicional necessário"
            ajuda="Quanto vender a mais para preservar a contribuição total, nas condições simuladas"
            valor={c.volumeAdicional !== null ? `+${percentual(c.volumeAdicional)} de unidades` : <span className="text-xs">{c.volumeExplicacao}</span>}
            forte
          />
        </dl>
      </Card>

      <section aria-labelledby="analise-uniforme" className="flex flex-col gap-3">
        <h2 id="analise-uniforme" className="text-base font-semibold">Análise de preço uniforme: mesmo preço em todas as modalidades</h2>
        <Pagamentos a={a} />
      </section>
      <section aria-labelledby="analise-desconto" className="flex flex-col gap-3">
        <h2 id="analise-desconto" className="text-base font-semibold">Impacto do desconto</h2>
        <Cenarios cenarios={s.cenarios} condicao={a.contexto.condicaoNome} />
      </section>
      <details className="rounded-lg border border-borda bg-white">
        <summary className="cursor-pointer px-5 py-4 text-base font-semibold">Análise de precificação: preço por modalidade para a mesma meta</summary>
        <div className="border-t border-borda p-3">
          <TabelaModalidades a={a} titulo="Preço necessário em cada modalidade" />
          <p className="px-2 pt-2 text-xs text-suave">A tabela completa também está na tela Precificação.</p>
        </div>
      </details>
      <MemoriaCalculo a={a} />
    </div>
  );
}

const SELO_TOM = { positivo: "verde", atencao: "ambar", negativo: "vermelho", neutro: "neutro" } as const;

function Cenarios({ cenarios, condicao }: { cenarios: CenarioDesconto[]; condicao: string }) {
  const dez = cenarios.find((c) => c.desconto === "0.10");
  const linhas: Array<[string, (c: CenarioDesconto) => string]> = [
    ["Preço cobrado", (c) => moeda(c.precoCobrado)],
    ["Desconto em reais", (c) => moeda(c.descontoReais)],
    ["Margem de contribuição", (c) => moeda(c.margemContribuicao)],
    ["Margem de contribuição %", (c) => percentual(c.margemContribuicaoPercentual)],
    ["Redução da contribuição", (c) => `${moeda(c.reducaoMargem)} (${percentual(c.perdaMargem)})`],
    ["Volume adicional para preservar a contribuição total", (c) => (c.volumeAdicional !== null ? `+${percentual(c.volumeAdicional)}` : "Não compensável")],
    ["Resultado operacional estimado", (c) => moeda(c.resultadoOperacional)],
  ];
  return (
    <Card>
      <CabecalhoCard titulo="Comparação de cenários" descricao={`Mesma modalidade de recebimento (${condicao}), base de custo e parâmetros; muda só o desconto. Isola o efeito do desconto.`} />
      <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[760px] table-fixed text-sm">
          <caption className="sr-only">Comparação de descontos</caption>
          <colgroup><col className="w-64" />{cenarios.map((c) => <col key={c.rotulo} />)}</colgroup>
          <thead className="text-left text-xs text-suave">
            <tr>
              <th scope="col" className="py-1 font-medium">Indicador</th>
              {cenarios.map((c) => <th key={c.rotulo} scope="col" className="py-1 text-right font-medium">{c.rotulo}</th>)}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {linhas.map(([rotulo, f]) => (
              <tr key={rotulo} className="border-t border-borda/60">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-suave">{rotulo}</th>
                {cenarios.map((c) => <td key={c.rotulo} className="py-2 pl-2 text-right whitespace-nowrap">{f(c)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-borda/60">
              <th scope="row" className="py-2 text-left font-normal text-suave">Situação</th>
              {cenarios.map((c) => (
                <td key={c.rotulo} className="py-2 pl-2 text-right">
                  <span className="inline-flex flex-col items-end gap-1 text-left">
                    <Selo tom={SELO_TOM[TOM_CLASSIFICACAO[c.classificacao]]} quebrar>{CLASSIFICACOES[c.classificacao].titulo}</Selo>
                  </span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        {dez && dez.perdaMargem !== null ? (
          <p className="mt-3 rounded-md bg-primaria-clara px-3 py-2 text-sm text-primaria-escura">
            Um desconto de 10% no preço reduz a margem de contribuição unitária em reais em {percentual(dez.perdaMargem)} (variação percentual, não pontos percentuais)
            {dez.volumeAdicional !== null ? ` e exige vender ${percentual(dez.volumeAdicional)} a mais para manter a mesma contribuição total.` : "."}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function Pagamentos({ a }: { a: AnaliseProduto }) {
  return (
    <Card>
      <CabecalhoCard titulo="Taxas de recebimento com o mesmo preço" descricao={`Mesmo preço e mesmo desconto (${percentual(a.simulacao.desconto)}) em todas as modalidades; muda só a taxa de recebimento. Isola o efeito das taxas. Diferença contra a modalidade de referência das metas de rentabilidade.`} />
      <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Comparação de taxas de recebimento com o mesmo preço</caption>
          <thead className="text-left text-xs text-suave">
            <tr>
              <th scope="col" className="py-1 font-medium">Modalidade</th>
              <th scope="col" className="py-1 text-right font-medium">Parcelas</th>
              <th scope="col" className="py-1 text-right font-medium">Taxa</th>
              <th scope="col" className="py-1 text-right font-medium">Preço final</th>
              <th scope="col" className="py-1 text-right font-medium">Margem de contribuição</th>
              <th scope="col" className="py-1 text-right font-medium">Resultado operacional</th>
              <th scope="col" className="py-1 text-right font-medium">Diferença na contribuição</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {a.simulacao.condicoes.map((c) => (
              <tr key={c.codigo} className={cn("border-t border-borda/60", c.codigo === a.contexto.condicao && "bg-primaria-clara/50")}>
                <th scope="row" className="py-2 text-left font-normal">
                  {c.nome} {c.ehReferencia ? <Selo tom="azul">Referência</Selo> : null}
                </th>
                <td className="py-2 text-right">{c.parcelas}</td>
                <td className="py-2 text-right">{c.taxa === null ? <span className="text-negativo">Pendente</span> : percentual(c.taxa)}</td>
                <td className="py-2 text-right">{moeda(c.precoCobrado)}</td>
                <td className="py-2 text-right">{moeda(c.margemContribuicao)}</td>
                <td className="py-2 text-right">{moeda(c.resultadoOperacional)}</td>
                <td className={cn("py-2 text-right", c.diferencaReferencia?.startsWith("-") ? "text-negativo" : "text-positivo")}>
                  {c.ehReferencia ? "—" : c.diferencaReferencia === null ? "—" : `${c.diferencaReferencia.startsWith("-") ? "" : "+"}${moeda(c.diferencaReferencia)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-1">
          <Nota>
            Hipótese H-01 (confirmada verbalmente, evidência documental pendente): no cartão, inclusive parcelado, a Popô recebe em D+1 com a taxa já descontada.
            A taxa de cada modalidade já inclui a antecipação; nenhum custo financeiro extra é somado.
          </Nota>
          <Nota>As taxas são fictícias e não representam contratos reais.</Nota>
        </div>
      </div>
    </Card>
  );
}
