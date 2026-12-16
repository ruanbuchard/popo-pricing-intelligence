import { AcessoRestrito, CabecalhoPagina } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { type Busca, lerFiltros } from "@/modules/analise/parametros-url";
import { hrefAnalise, mensagemErroSegura, resolverProduto } from "@/modules/analise/contexto-navegacao";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { classesBotao } from "@/components/ui/botao";
import { type AnaliseProduto, analisarProduto, listarCondicoes, listarProdutos } from "@/modules/analise/precificacao";
import { hojeSP } from "@/modules/cadastros/formatar";
import { Aviso, CartaoIndicador, Linha, Nota, TOM_CLASSIFICACAO } from "./blocos";
import { FormularioFiltros } from "./filtros";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { estadoIA } from "@/modules/ia/config";
import { ROTULO_BASE, dataBR, markup, moeda, percentual } from "./formato";
import { MemoriaCalculo, ResultadoEstruturado } from "./memoria";
import { TabelaModalidades } from "./tabela-modalidades";
import { ReguaPrecos } from "./regua-precos";
import { Kpi } from "@/components/ui/kpi";
import { cn } from "@/lib/utils";
import { Decimal } from "@/modules/pricing-engine";
import { type Composicao, composicaoPreco, montarRegua } from "@/modules/analise/regua-precos";

const CATEGORIA: Record<string, string> = { automotiva: "Automotiva", motocicleta: "Motocicleta", pesada: "Pesada", estacionaria: "Estacionária" };

export async function PaginaPrecificacao({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const filtros = lerFiltros(await searchParams, hojeSP());
  const client = await createSupabaseServerClient();
  const [produtos, condicoes] = await Promise.all([listarProdutos(client), listarCondicoes(client, filtros.data)]);
  const { produtoId, aviso: avisoProduto } = resolverProduto(filtros.produtoInformado, filtros.produtoId, produtos);

  let analise: AnaliseProduto | null = null;
  let erro: string | null = null;
  if (produtoId) {
    try {
      analise = await analisarProduto(client, { produtoId, data: filtros.data, base: filtros.base, condicao: filtros.condicao });
    } catch (e) {
      erro = mensagemErroSegura("precificacao", e);
    }
  }

  return (
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="Precificação"
        descricao="Quanto custa vender uma bateria, qual preço cobre as despesas e qual preço atinge a margem desejada. Todos os números vêm do motor financeiro, com os dados cadastrados."
        acoes={<AvisoFicticio />}
      />
      {produtos.length === 0 ? (
        <Aviso tom="neutro" titulo="Nenhuma bateria cadastrada">Cadastre baterias em Cadastros › Baterias.</Aviso>
      ) : (
        <FormularioFiltros
          acao="/inteligencia/precificacao"
          produtos={produtos}
          condicoes={condicoes}
          filtros={filtros}
          produtoId={produtoId ?? ""}
          base={analise?.contexto.baseCusto ?? filtros.base ?? "aquisicao"}
          condicao={analise?.contexto.condicao ?? filtros.condicao ?? ""}
        />
      )}
      {avisoProduto ? <div className="mb-4"><Aviso tom={avisoProduto.tom} titulo={avisoProduto.titulo}>{avisoProduto.texto}</Aviso></div> : null}
      {filtros.erros.map((e) => (
        <div key={e} className="mb-4"><Aviso tom="atencao" titulo={e} papel="note" /></div>
      ))}
      {erro ? <Aviso tom="negativo" titulo="Não foi possível analisar esta bateria">{erro}</Aviso> : null}
      {analise ? (
        <nav aria-label="Próximos passos" className="mb-6 flex flex-wrap items-center gap-2">
          <Link
            href={hrefAnalise("simulador", { produtoId: analise.produto.id, data: analise.contexto.dataReferencia, base: analise.contexto.baseCusto, condicao: analise.contexto.condicao })}
            className={classesBotao("secundario", "sm")}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            Simular desconto de {analise.produto.codigo}
          </Link>
          <span className="text-xs text-suave">Abre o Simulador com a mesma bateria, data, base de custo e modalidade.</span>
        </nav>
      ) : null}
      {analise ? <Conteudo a={analise} tecnico={usuario.papel === "admin"} /> : null}
      {analise ? <SecaoIA a={analise} /> : null}
    </>
  );
}

function SecaoIA({ a }: { a: AnaliseProduto }) {
  const ia = estadoIA();
  return (
    <div className="mt-8">
      <AnaliseIA
        tipo="produto"
        rotulo="Analisar este produto com IA"
        parametros={{ produto: a.produto.id, data: a.contexto.dataReferencia, base: a.contexto.baseCusto, condicao: a.contexto.condicao }}
        disponivel={ia.ativa}
        motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
      />
    </div>
  );
}

function Conteudo({ a, tecnico }: { a: AnaliseProduto; tecnico: boolean }) {
  const p = a.preco;
  const cls = TOM_CLASSIFICACAO[p.classificacao];
  const param = (k: string) => a.parametros.find((x) => x.chave === k);
  const chaveCusto = a.contexto.baseCusto === "reposicao" ? "custoReposicao" : "custoAquisicao";
  const custo = param(chaveCusto);
  const taxa = param("condicaoPagamento");
  const composicao = composicaoPreco(
    {
      preco: p.precoTabela,
      custo: custo?.valor ?? null,
      tributos: param("tributos")?.valor ?? null,
      despesasVariaveis: param("despesasVariaveis")?.valor ?? null,
      taxaRecebimento: taxa?.valor ?? null,
      rateioFixas: param("despesasFixasRateadas")?.valor ?? null,
    },
    p.tabela.resultadoOperacional,
  );
  const comercializar = composicao.calculada
    ? composicao.parcelas.filter((x) => x.chave !== "custo" && x.chave !== "resultado").reduce((s, x) => s.plus(x.valor), new Decimal(0))
    : null;
  const regua = montarRegua(
    { atual: p.precoTabela, cobertura: p.precoMinimoPraticavel, equilibrio: p.precoEquilibrioOperacional, alvo: p.precoAlvoComercial },
    p.classificacao,
  );
  const distancia = (ref: string | null) => (ref === null || p.precoTabela === null ? null : new Decimal(ref).minus(p.precoTabela));
  const ateEquilibrio = distancia(p.precoEquilibrioOperacional);
  const ateAlvo = distancia(p.precoAlvoComercial);
  const sobra = p.percentualVariavel !== null && param("despesasFixasRateadas")?.valor ? new Decimal(1).minus(p.percentualVariavel).minus(param("despesasFixasRateadas")!.valor!) : null;
  const ro = p.tabela.resultadoOperacional === null ? null : new Decimal(p.tabela.resultadoOperacional);
  const textoDistancia = (d: Decimal | null) => (d === null ? undefined : d.isZero() ? "Igual ao preço atual" : `${moeda(d.abs().toFixed())} ${d.gt(0) ? "acima" : "abaixo"} do preço atual`);

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-5" aria-labelledby="produto-titulo">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-suave">{a.produto.codigo}</p>
            <h2 id="produto-titulo" className="text-lg font-semibold">{a.produto.marca} {a.produto.modelo}</h2>
            {a.produto.descricao ? <p className="text-sm text-suave">{a.produto.descricao}</p> : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Selo tom={a.produto.ativo ? "verde" : "neutro"}>{a.produto.ativo ? "Ativa" : "Inativa"}</Selo>
            <Selo>{CATEGORIA[a.produto.categoria] ?? a.produto.categoria}</Selo>
            <Selo>{a.produto.capacidadeAh.replace(".", ",")} Ah</Selo>
          </div>
        </div>
        <p className="mt-2 text-sm text-suave">
          Referência {dataBR(a.contexto.dataReferencia)} · {a.contexto.condicaoNome} · {ROTULO_BASE[a.contexto.baseCusto]} · Fornecedor: {a.produto.fornecedor ?? "não informado"}
        </p>
      </Card>

      <Aviso tom={cls} titulo={`Situação do preço atual: ${p.classificacaoTitulo}`}>
        {p.classificacaoExplicacao} Com dados fictícios ou estimados, esta é uma leitura de simulação, não uma recomendação definitiva.
      </Aviso>

      <section aria-label="Indicadores principais" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi titulo={`Quanto custa adquirir (${ROTULO_BASE[a.contexto.baseCusto].toLowerCase()})`} valor={moeda(custo?.valor ?? null)} ajuda="Custo da bateria na data de referência. Não inclui taxas de cartão.">
          {custo ? <span className="mt-1"><SeloQualidade status={custo.status} /></span> : null}
        </Kpi>
        <Kpi
          titulo="Quanto custa vender (no preço atual)"
          valor={moeda(comercializar?.toFixed() ?? null)}
          detalhe={comercializar && p.precoTabela ? `${percentual(comercializar.div(p.precoTabela).toFixed())} do preço` : undefined}
          ajuda={composicao.calculada ? "Tributos, despesas variáveis, taxa de recebimento e rateio estimado das despesas fixas." : `Falta: ${composicao.faltantes.join(", ")}.`}
        />
        <CartaoIndicador titulo="Preço atual (tabela)" valor={moeda(p.precoTabela)} ajuda="Preço de tabela cadastrado, na modalidade escolhida." qualidade={p.indicadores.tabelaContribuicao} />
        <CartaoIndicador
          titulo="Resultado operacional estimado por unidade"
          valor={moeda(p.tabela.resultadoOperacional)}
          destaque={<p className="text-sm font-medium tabular-nums text-texto">Margem de contribuição {moeda(p.tabela.margemContribuicao)} ({percentual(p.tabela.margemContribuicaoPercentual)}) − rateio das fixas</p>}
          ajuda="O que sobra por unidade depois do custo, das despesas variáveis e do rateio estimado das despesas fixas. Não é lucro líquido."
          qualidade={p.indicadores.operacional}
        />
        <CartaoIndicador
          titulo="Preço de cobertura"
          valor={moeda(p.precoMinimoPraticavel)}
          destaque={textoDistancia(distancia(p.precoMinimoPraticavel))}
          ajuda="Cobre só o custo e as despesas variáveis: nada sobra para as despesas fixas. Não é preço sustentável."
          qualidade={p.indicadores.contribuicao}
        />
        <CartaoIndicador
          titulo="Equilíbrio operacional estimado"
          valor={moeda(p.precoEquilibrioOperacional)}
          destaque={textoDistancia(ateEquilibrio)}
          ajuda={
            ro !== null && ro.lt(0) && sobra !== null && sobra.gt(0)
              ? `Resultado zero. O déficit atual é de ${moeda(ro.abs().toFixed())}, mas o preço precisa subir mais (${moeda(ateEquilibrio?.toFixed() ?? null)}): a cada R$ 1,00 a mais, tributos, despesas, taxa e rateio também sobem, e só ${sobra.times(100).toFixed().replace(".", ",")} centavos viram resultado.`
              : "Preço em que o resultado operacional estimado por unidade é zero."
          }
          qualidade={p.indicadores.operacional}
        />
        <CartaoIndicador
          titulo="Preço-alvo"
          valor={moeda(p.precoAlvoComercial)}
          destaque={textoDistancia(ateAlvo)}
          ajuda="Cobre custos, despesas, rateio estimado e a margem operacional desejada. Arredondado para cima ao centavo. É uma meta, não uma situação atingida."
          qualidade={p.indicadores.alvo}
        />
        <CartaoIndicador
          titulo="Reajuste necessário para atingir a meta"
          valor={percentual(p.reajusteNecessario)}
          destaque={ateAlvo !== null && ateAlvo.gt(0) ? `${moeda(ateAlvo.toFixed())} por unidade` : ateAlvo !== null ? "O preço atual já atinge a meta" : undefined}
          ajuda="(Preço-alvo − preço atual) ÷ preço atual."
          qualidade={p.indicadores.comparacaoMeta}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <ReguaPrecos regua={regua} atual={p.precoTabela} />
        <ComposicaoPreco c={composicao} taxaNome={a.contexto.condicaoNome} />
      </div>

      <TabelaModalidades a={a} />

      {a.faltantes.length > 0 || p.erros.length > 0 ? (
        <Card>
          <CabecalhoCard titulo="Qualidade das informações" descricao="Validade matemática, confiabilidade dos dados e uso empresarial são avaliados separadamente." />
          <div className="space-y-3 px-5 py-4">
            {a.faltantes.length > 0 ? (
              <Aviso tom="atencao" titulo="Informações faltantes" papel="note">
                <ul className="list-disc pl-5">{a.faltantes.map((f) => <li key={f}>{f}</li>)}</ul>
                <p className="mt-1">Só os indicadores que dependem desses dados ficam bloqueados. Nada é tratado como zero nem estimado automaticamente.</p>
              </Aviso>
            ) : null}
            {p.erros.length > 0 ? <Aviso tom="negativo" titulo="Inconsistências encontradas">{p.erros.join(" ")}</Aviso> : null}
          </div>
        </Card>
      ) : (
        <Nota>Nenhum dado faltante para esta análise. Os dados existem, mas são fictícios ou estimados: os resultados servem só para simulação.</Nota>
      )}

      <Card>
        <details>
          <summary className="cursor-pointer px-5 py-4 text-base font-semibold">Premissas e parâmetros usados</summary>
          <div className="border-t border-borda">
            <p className="px-5 pt-3 text-sm text-suave">
              Base de custo: {ROTULO_BASE[a.contexto.baseCusto]}
              {a.contexto.baseCustoPolitica && a.contexto.baseCustoPolitica !== a.contexto.baseCusto ? " (as metas usam a outra base; alterado para análise)" : " (base das metas de rentabilidade vigentes)"}.
            </p>
            <dl className="px-5 py-2">
              {a.parametros.filter((x) => x.chave !== "precoTabela").map((x) => (
                <Linha
                  key={x.chave}
                  rotulo={`${x.nome} (${x.simbolo})`}
                  ajuda={x.origem}
                  valor={
                    <span className="flex items-center justify-end gap-2">
                      <SeloQualidade status={x.status} />
                      {x.valor === null ? <span className="text-negativo">Pendente</span> : x.tipo === "moeda" ? moeda(x.valor) : percentual(x.valor)}
                    </span>
                  }
                />
              ))}
            </dl>
          </div>
        </details>
      </Card>

      <Card>
        <details>
          <summary className="cursor-pointer px-5 py-4 text-base font-semibold">Comparação no preço atual e no preço-alvo</summary>
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto border-t border-borda px-5 py-3">
            <table className="w-full text-sm">
              <caption className="sr-only">Comparação entre preço de tabela e preço-alvo</caption>
              <thead className="text-left text-xs text-suave">
                <tr>
                  <th scope="col" className="py-1 font-medium">Indicador</th>
                  <th scope="col" className="py-1 text-right font-medium">No preço atual</th>
                  <th scope="col" className="py-1 text-right font-medium">No preço-alvo comercial ({moeda(p.precoAlvoComercial)})</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {(
                  [
                    ["Preço", moeda(p.precoTabela), moeda(p.precoAlvoComercial)],
                    ["Margem de contribuição", moeda(p.tabela.margemContribuicao), moeda(p.alvo.margemContribuicao)],
                    ["Margem de contribuição %", percentual(p.tabela.margemContribuicaoPercentual), percentual(p.alvo.margemContribuicaoPercentual)],
                    ["Resultado operacional estimado por unidade", moeda(p.tabela.resultadoOperacional), moeda(p.alvo.resultadoOperacional)],
                    ["Margem operacional estimada", percentual(p.tabela.margemOperacional), percentual(p.alvo.margemOperacional)],
                    ["Acréscimo sobre o custo", percentual(p.tabela.acrescimoSobreCusto), percentual(p.alvo.acrescimoSobreCusto)],
                  ] as const
                ).map(([r, a1, a2]) => (
                  <tr key={r} className="border-t border-borda/60">
                    <th scope="row" className="py-2 text-left font-normal text-suave">{r}</th>
                    <td className="py-2 text-right">{a1}</td>
                    <td className="py-2 text-right">{a2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-3 rounded-md bg-fundo px-3">
              <Linha rotulo="Reajuste necessário para atingir o preço-alvo" ajuda="(Preço-alvo − preço atual) ÷ preço atual" valor={percentual(p.reajusteNecessario)} forte />
              <Linha rotulo="Diferença em reais (atual − alvo)" valor={moeda(p.diferencaAbsoluta)} />
              <Linha rotulo="Markup multiplicador" ajuda="Custo × markup = preço-alvo exato, antes do arredondamento" valor={markup(p.markupMultiplicador)} />
            </dl>
            <div className="mt-3 space-y-1">
              <Nota>Os valores no preço-alvo usam o preço-alvo comercial, arredondado para cima ao centavo. Por isso o resultado aqui pode ficar um centavo acima do que aparece na memória de cálculo, que usa o preço-alvo exato.</Nota>
              <Nota>Margem de contribuição é % do preço; acréscimo sobre o custo é % do custo. São conceitos diferentes.</Nota>
            </div>
          </div>
        </details>
      </Card>

      <MemoriaCalculo a={a} />
      {tecnico ? <ResultadoEstruturado a={a} /> : null}
    </div>
  );
}

function ComposicaoPreco({ c, taxaNome }: { c: Composicao; taxaNome: string }) {
  const COR: Record<string, string> = {
    custo: "bg-marinho-700",
    tributos: "bg-primaria",
    despesasVariaveis: "bg-primaria/70",
    taxaRecebimento: "bg-primaria/45",
    rateioFixas: "bg-suave",
    resultado: "bg-positivo",
  };
  return (
    <Card>
      <CabecalhoCard titulo="Para onde vai o preço atual" descricao="Decomposição do preço atual nas parcelas que o motor usa. A soma das parcelas é igual ao preço." />
      <div className="px-5 py-4">
        {!c.calculada ? (
          <Aviso tom="neutro" titulo="Composição indisponível" papel="note">Falta: {c.faltantes.join(", ")}. Nada é tratado como zero.</Aviso>
        ) : (
          <>
            <div className="flex h-4 overflow-hidden rounded-full border border-borda" aria-hidden>
              {c.parcelas.filter((x) => new Decimal(x.valor).gt(0)).map((x) => (
                <div key={x.chave} className={cn("h-full border-r-2 border-white last:border-r-0", COR[x.chave])} style={{ width: `${new Decimal(x.percentualPreco).times(100).toDecimalPlaces(2).toNumber()}%` }} />
              ))}
            </div>
            <table className="mt-3 w-full text-sm">
              <caption className="sr-only">Composição do preço atual</caption>
              <thead className="text-left text-xs text-suave">
                <tr>
                  <th scope="col" className="py-1 font-medium">Parcela</th>
                  <th scope="col" className="py-1 text-right font-medium">R$</th>
                  <th scope="col" className="py-1 text-right font-medium">% do preço</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {c.parcelas.map((x) => {
                  const negativo = new Decimal(x.valor).lt(0);
                  return (
                    <tr key={x.chave} className={cn("border-t border-borda/60", x.chave === "resultado" && "font-semibold")}>
                      <th scope="row" className="flex items-center gap-2 py-1.5 text-left font-normal">
                        <span className={cn("size-2.5 shrink-0 rounded-sm", negativo ? "bg-negativo" : COR[x.chave])} aria-hidden />
                        {x.chave === "taxaRecebimento" ? `${x.rotulo} (${taxaNome})` : x.rotulo}
                      </th>
                      <td className={cn("py-1.5 text-right", negativo && "text-negativo")}>{moeda(x.valor)}</td>
                      <td className={cn("py-1.5 text-right", negativo && "text-negativo")}>{percentual(x.percentualPreco)}</td>
                    </tr>
                  );
                })}
                <tr className="border-t-2 border-borda">
                  <th scope="row" className="py-1.5 text-left">Preço atual</th>
                  <td className="py-1.5 text-right font-semibold">{moeda(c.preco)}</td>
                  <td className="py-1.5 text-right">100,00%</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-2 space-y-1">
              {new Decimal(c.parcelas.at(-1)!.valor).lt(0) ? (
                <Nota>Resultado negativo: as parcelas de custo e despesas somam mais que o preço. A diferença aparece em vermelho e fica fora da barra.</Nota>
              ) : null}
              <Nota>{c.confereComMotor ? "O resultado confere com o calculado pelo motor financeiro." : "Atenção: o resultado desta decomposição não confere com o do motor. Consulte a memória de cálculo."}</Nota>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
