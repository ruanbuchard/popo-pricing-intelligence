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
import { Aviso, CartaoIndicador, Linha, Nota, QualidadeCurta, TOM_CLASSIFICACAO } from "./blocos";
import { FormularioFiltros } from "./filtros";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { estadoIA } from "@/modules/ia/config";
import { ROTULO_BASE, dataBR, markup, moeda, percentual } from "./formato";
import { MemoriaCalculo, ResultadoEstruturado } from "./memoria";
import { TabelaModalidades } from "./tabela-modalidades";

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
        <dl className="mt-3 grid gap-x-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Linha rotulo="Fornecedor" valor={a.produto.fornecedor ?? "Não informado"} />
          <Linha rotulo="Categoria de devolução" valor={a.produto.categoriaDevolucao ?? "Não informada"} />
          <Linha rotulo="Preço de tabela vigente" valor={moeda(p.precoTabela)} forte />
          <Linha rotulo="Referência" valor={`${dataBR(a.contexto.dataReferencia)} · ${a.contexto.condicaoNome}`} />
        </dl>
      </Card>

      <section aria-label="Indicadores principais" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoIndicador titulo="Preço atual (tabela)" valor={moeda(p.precoTabela)} ajuda="Preço de tabela cadastrado, na condição de referência." qualidade={p.indicadores.tabelaContribuicao} />
        <CartaoIndicador titulo="Preço-alvo" valor={moeda(p.precoAlvoComercial)} ajuda="Cobre custo, despesas, rateio estimado e a margem desejada. Arredondado para cima." qualidade={p.indicadores.alvo} />
        <CartaoIndicador
          titulo="Margem de contribuição (no preço de tabela)"
          valor={moeda(p.tabela.margemContribuicao)}
          destaque={<p className="text-sm font-medium tabular-nums text-suave">{percentual(p.tabela.margemContribuicaoPercentual)} do preço</p>}
          ajuda="O que sobra de cada venda depois do custo e das despesas variáveis."
          qualidade={p.indicadores.tabelaContribuicao}
        />
        <CartaoIndicador titulo="Reajuste necessário para atingir o preço-alvo" valor={percentual(p.reajusteNecessario)} ajuda="(Preço-alvo − preço atual) ÷ preço atual. Negativo: o preço atual já está acima do alvo." qualidade={p.indicadores.comparacaoMeta} />
      </section>

      <Aviso tom={cls} titulo={`Situação do preço atual: ${p.classificacaoTitulo}`}>
        {p.classificacaoExplicacao} Com dados fictícios ou estimados, esta é uma leitura de simulação, não uma recomendação definitiva.
      </Aviso>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CabecalhoCard titulo="Composição financeira" descricao={`Base de custo: ${ROTULO_BASE[a.contexto.baseCusto]}${a.contexto.baseCustoPolitica && a.contexto.baseCustoPolitica !== a.contexto.baseCusto ? " (as metas usam a outra base; alterado para análise)" : " (base das metas de rentabilidade vigentes)"}.`} />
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
        </Card>

        <Card>
          <CabecalhoCard titulo="Preço atual × preço-alvo" descricao="Os mesmos indicadores calculados sobre cada preço." />
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
            <table className="w-full text-sm">
              <caption className="sr-only">Comparação entre preço de tabela e preço-alvo</caption>
              <thead className="text-left text-xs text-suave">
                <tr>
                  <th scope="col" className="py-1 font-medium">Indicador</th>
                  <th scope="col" className="py-1 text-right font-medium">No preço de tabela</th>
                  <th scope="col" className="py-1 text-right font-medium">No preço-alvo</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {(
                  [
                    ["Preço", moeda(p.precoTabela), moeda(p.precoAlvoComercial)],
                    ["Margem de contribuição", moeda(p.tabela.margemContribuicao), moeda(p.alvo.margemContribuicao)],
                    ["Margem de contribuição %", percentual(p.tabela.margemContribuicaoPercentual), percentual(p.alvo.margemContribuicaoPercentual)],
                    ["Resultado operacional estimado", moeda(p.tabela.resultadoOperacional), moeda(p.alvo.resultadoOperacional)],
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
              <Linha rotulo="Diferença em reais (tabela − alvo)" valor={moeda(p.diferencaAbsoluta)} />
            </dl>
            <div className="mt-3 space-y-1">
              <Nota>Resultado operacional estimado = margem de contribuição − rateio estimado das despesas fixas. É uma estimativa: não é lucro líquido nem resultado contábil realizado.</Nota>
              <Nota>Margem de contribuição é % do preço; acréscimo sobre o custo é % do custo. São conceitos diferentes.</Nota>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CabecalhoCard titulo="Preços de referência" descricao="Três referências para a tomada de decisão financeira, na condição de referência. Cada uma mostra a qualidade dos dados de que depende." />
        <div className="grid gap-6 px-5 py-4 md:grid-cols-3">
          <div>
            <dl>
              <Linha
                rotulo="Limite de cobertura dos custos variáveis"
                ajuda="Arredondado para cima. Nesse preço a contribuição é praticamente nula: cobre custo e despesas variáveis, mas nada das despesas fixas. Não é um preço sustentável."
                valor={moeda(p.precoMinimoPraticavel)}
                forte
              />
            </dl>
            <QualidadeCurta q={p.indicadores.contribuicao} />
          </div>
          <div>
            <dl>
              <Linha rotulo="Preço de equilíbrio operacional estimado" ajuda="Cobre também o rateio estimado das despesas fixas: resultado operacional estimado zero." valor={moeda(p.precoEquilibrioOperacional)} forte />
            </dl>
            <QualidadeCurta q={p.indicadores.operacional} />
          </div>
          <div>
            <dl>
              <Linha rotulo="Preço-alvo" ajuda="Cobre custos, despesas, rateio estimado e a margem operacional desejada." valor={moeda(p.precoAlvoComercial)} forte />
              <Linha rotulo="Markup multiplicador" ajuda="Custo × markup = preço-alvo" valor={markup(p.markupMultiplicador)} />
              <Linha rotulo="Acréscimo sobre o custo no preço-alvo" valor={percentual(p.alvo.acrescimoSobreCusto)} />
            </dl>
            <QualidadeCurta q={p.indicadores.alvo} />
          </div>
        </div>
        <div className="px-5 pb-4">
          <Nota>O markup divisor, a diferença percentual sobre o preço-alvo e os valores exatos (sem arredondar) estão na memória de cálculo.</Nota>
        </div>
      </Card>

      <TabelaModalidades a={a} />

      <Card>
        <CabecalhoCard titulo="Qualidade das informações" descricao="Validade matemática, confiabilidade dos dados e uso empresarial são avaliados separadamente." />
        <div className="space-y-3 px-5 py-4">
          {a.faltantes.length > 0 ? (
            <Aviso tom="atencao" titulo="Informações faltantes" papel="note">
              <ul className="list-disc pl-5">
                {a.faltantes.map((f) => <li key={f}>{f}</li>)}
              </ul>
              <p className="mt-1">Só os indicadores que dependem desses dados ficam bloqueados. Nada é tratado como zero nem estimado automaticamente.</p>
            </Aviso>
          ) : (
            <Aviso tom="positivo" titulo="Nenhum dado faltante para esta análise" papel="note">Os dados existem, mas são fictícios ou estimados: os resultados servem só para simulação.</Aviso>
          )}
          {p.erros.length > 0 ? <Aviso tom="negativo" titulo="Inconsistências encontradas">{p.erros.join(" ")}</Aviso> : null}
        </div>
      </Card>

      <MemoriaCalculo a={a} />
      {tecnico ? <ResultadoEstruturado a={a} /> : null}
    </div>
  );
}
