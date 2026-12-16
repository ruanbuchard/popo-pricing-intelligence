import { AcaoConfirmada } from "@/components/ui/acao-confirmada";
import Link from "next/link";
import { Archive, ArchiveRestore, CircleAlert, CircleCheck } from "lucide-react";
import { CabecalhoPagina, AcessoRestrito } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Aviso, CartaoIndicador, Nota } from "@/components/analise/blocos";
import { dataBR, moeda, giro, percentual, AUSENTE } from "@/components/analise/formato";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Rotulo, Selecao } from "@/components/ui/campo";
import { SeloQualidade } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { type Busca } from "@/modules/analise/parametros-url";
import { analisarRentabilidade } from "@/modules/analise/rentabilidade";
import { EscolhaProjecao } from "@/components/analise/escolha-projecao";
import { listarCapital } from "@/modules/dados/capital-investimentos";
import { estadoIA } from "@/modules/ia/config";
import { Decimal } from "@/modules/pricing-engine";
import { arquivar } from "@/modules/rentabilidade/acoes";
import { CAMPOS_CAPITAL, MOMENTOS } from "@/modules/rentabilidade/campos";
import { FormularioCapital } from "./formularios";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const um = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);
const paraCampo = (v: string | null | undefined) => (v === null || v === undefined ? "" : new Decimal(v).toFixed().replace(".", ","));

export async function PaginaRentabilidade({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const busca = await searchParams;
  const pedido = um(busca.projecao);
  const client = await createSupabaseServerClient();
  const [{ projecoes, analise: a }, registros] = await Promise.all([analisarRentabilidade(client, pedido && UUID.test(pedido) ? pedido : undefined), listarCapital(client)]);
  const ia = estadoIA();
  // UX-3 (1.3): projeção pedida inexistente não é trocada por outra em silêncio.
  const projecaoNaoEncontrada = Boolean(pedido?.trim()) && !projecoes.some((p) => p.id.toLowerCase() === pedido!.trim().toLowerCase());
  const novo = um(busca.novo);
  const editar = um(busca.editar);
  const ok = um(busca.ok);
  const erro = um(busca.erro);
  const voltar = `/inteligencia/rentabilidade${a ? `?projecao=${a.projecao.id}` : ""}#capital`;

  let formulario: React.ReactNode = null;
  if (novo === "detalhado" || novo === "consolidado") {
    const ini: Record<string, string> = { status_dado: "ficticia", momento: "referencia" };
    if (a) ini.competencia = a.projecao.competencia.slice(0, 7);
    formulario = <FormularioCapital key={`novo-${novo}`} modo={novo} projecao={a?.projecao.id} iniciais={ini} cancelar={voltar} />;
  } else if (editar && UUID.test(editar)) {
    const r = registros.find((x) => x.id === editar);
    if (r) {
      const ini: Record<string, string> = {
        criterio_avaliacao: r.criterio, status_dado: r.status, origem: r.origem, data_referencia: r.dataReferencia, responsavel: r.responsavel, observacoes: r.observacoes ?? "",
      };
      for (const [k, v] of Object.entries(r.valores)) ini[k] = paraCampo(v);
      formulario = <FormularioCapital key={`ed-${editar}`} modo={r.modo} id={r.id} projecao={a?.projecao.id} iniciais={ini} cancelar={voltar} />;
    }
  }

  return (
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="Rentabilidade"
        descricao="Retorno operacional projetado sobre o capital operacional informado, com a decomposição em margem e giro do capital. Lucratividade mede quanto sobra das vendas; rentabilidade mede quanto o resultado remunera o capital empregado."
        acoes={<AvisoFicticio />}
      />
      {projecaoNaoEncontrada && projecoes.length > 0 ? (
        <div className="flex flex-col gap-4">
          <Aviso tom="atencao" titulo="Projeção do endereço não encontrada">
            A projeção pedida não existe, foi arquivada ou você não tem acesso a ela. Nenhuma outra foi aberta no lugar: escolha a competência que deseja analisar.
          </Aviso>
          <Card className="p-4"><EscolhaProjecao projecoes={projecoes} action="/inteligencia/rentabilidade" rotuloBotao="Ver rentabilidade" /></Card>
        </div>
      ) : projecoes.length === 0 || !a ? (
        <Aviso tom="neutro" titulo="Nenhuma projeção da DRE cadastrada">Cadastre uma projeção na DRE gerencial para relacionar resultado e capital.</Aviso>
      ) : (
        <>
          <form method="get" action="/inteligencia/rentabilidade" className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <Rotulo htmlFor="projecao">Projeção da DRE</Rotulo>
              <Selecao id="projecao" name="projecao" defaultValue={a.projecao.id}>
                {projecoes.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.nome} · {dataBR(p.competencia).slice(3)}</option>)}
              </Selecao>
            </div>
            <button type="submit" className={classesBotao("secundario")}>Ver rentabilidade</button>
          </form>

          <div className="mb-6 flex flex-col gap-2">
            <Aviso tom="neutro" titulo={`Projeção para ${dataBR(a.projecao.competencia).slice(3)}: não é resultado realizado`} papel="note">
              Resultado operacional da DRE gerencial projetada ({a.projecao.codigo}) e capital operacional informado do mesmo mês e segmento. Não é ROIC contábil, ROE, ROA nem rentabilidade líquida: não há lucro líquido apurado.
            </Aviso>
            {a.motivo ? <Aviso tom="atencao" titulo="Retorno sobre o capital indisponível">{a.motivo}</Aviso> : null}
            {a.capitalBase.tipo === "referencia" ? (
              <Aviso tom="neutro" titulo="Capital de referência" papel="note">{a.capitalBase.descricao}</Aviso>
            ) : null}
          </div>

          <section aria-label="Indicadores de rentabilidade" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <CartaoIndicador titulo="Retorno operacional sobre o capital (mês)" valor={percentual(a.retornoOperacional)} ajuda="Resultado operacional projetado ÷ capital operacional informado." />
            <CartaoIndicador titulo="Margem operacional" valor={percentual(a.margemOperacional)} ajuda="Resultado operacional ÷ faturamento projetado (lucratividade)." />
            <CartaoIndicador titulo="Giro do capital (mês)" valor={giro(a.giroCapital)} ajuda="Faturamento ÷ capital operacional. Não é giro de estoque." />
            <CartaoIndicador
              titulo={a.capitalBase.tipo === "medio" ? "Capital médio do período" : "Capital operacional informado"}
              valor={moeda(a.capitalBase.valor)}
              ajuda={a.capitalBase.valor === null ? "Nenhuma posição de capital neste mês." : a.capitalBase.tipo === "medio" ? "(Capital inicial + capital final) ÷ 2." : "Posição de referência informada."}
            />
          </section>

          <Card className="mb-6 p-5" id="decomposicao">
            <CabecalhoCard titulo="De onde vem o retorno" descricao="Retorno operacional = margem operacional × giro do capital. O mesmo retorno pode vir de margem maior ou de uso mais eficiente do capital." />
            <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <caption className="sr-only">Decomposição da rentabilidade</caption>
                <tbody>
                  {[
                    ["Faturamento projetado", moeda(a.faturamento)],
                    ["Margem de contribuição", moeda(a.margemContribuicao)],
                    ["Resultado operacional projetado", moeda(a.resultadoOperacional)],
                    ["Margem operacional (resultado ÷ faturamento)", percentual(a.margemOperacional)],
                    ["Capital operacional (base)", moeda(a.capitalBase.valor)],
                    ["Giro do capital (faturamento ÷ capital)", giro(a.giroCapital)],
                    ["Retorno operacional (margem × giro)", percentual(a.retornoOperacional)],
                    ["Complementar: retorno anual simples (× 12, ver premissa; não é previsão)", percentual(a.retornoAnualSimples)],
                  ].map(([r, v]) => (
                    <tr key={r} className="border-b border-borda/60 last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">{r}</th>
                      <td className={cn("py-2 text-right tabular-nums whitespace-nowrap", v?.includes("-") && "text-negativo")}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {a.decomposicaoConfere === true ? <p className="mt-2 text-xs text-suave">Conferência: margem operacional × giro = retorno operacional (sem diferença).</p> : null}
            <div className="mt-3 flex flex-col gap-1">
              {a.premissas.map((p) => <Nota key={p}>{p}</Nota>)}
            </div>
          </Card>

          <div className="mb-6">
            <AnaliseIA tipo="rentabilidade" rotulo="Interpretar a rentabilidade com IA" parametros={{ projecao: a.projecao.id }} disponivel={ia.ativa} motivoIndisponivel={ia.ativa ? undefined : ia.motivo} />
          </div>
        </>
      )}

      <Card className="mb-6 p-5" id="capital">
        <CabecalhoCard
          titulo="Capital operacional informado"
          descricao="Ativos operacionais menos passivos operacionais do segmento de baterias, por mês. Com início e fim do mês, o sistema usa o capital médio; com uma só posição, usa a posição de referência."
        />
        {ok ? (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-positivo/20 bg-positivo-claro px-3 py-2 text-sm text-positivo"><CircleCheck className="size-4" aria-hidden />{ok.slice(0, 200)}</p>
        ) : null}
        {erro ? (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo"><CircleAlert className="size-4" aria-hidden />{erro.slice(0, 200)}</p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/inteligencia/rentabilidade?${a ? `projecao=${a.projecao.id}&` : ""}novo=detalhado#capital`} className={classesBotao("secundario")}>Novo capital por componente</Link>
          <Link href={`/inteligencia/rentabilidade?${a ? `projecao=${a.projecao.id}&` : ""}novo=consolidado#capital`} className={classesBotao("secundario")}>Novo capital consolidado</Link>
        </div>
        {formulario}
        {a && a.posicoes.length ? (
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Composição do capital operacional usado</caption>
              <thead>
                <tr className="border-b border-borda text-left text-xs text-suave">
                  <th scope="col" className="py-2 pr-3 font-medium">Componente</th>
                  {a.posicoes.map((p) => <th key={p.id} scope="col" className="py-2 pr-3 text-right font-medium">{MOMENTOS[p.momento]}</th>)}
                </tr>
              </thead>
              <tbody>
                {a.posicoes[0]!.componentes.map((c, i) => (
                  <tr key={c.chave} className="border-b border-borda/60">
                    <th scope="row" className={cn("py-2 pr-3 text-left font-normal", c.tipo === "passivo" && "pl-4")}>{c.tipo === "passivo" ? `(−) ${c.rotulo}` : c.rotulo}</th>
                    {a.posicoes.map((p) => <td key={p.id} className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{p.componentes[i]?.valor === null ? AUSENTE : moeda(p.componentes[i]?.valor)}</td>)}
                  </tr>
                ))}
                <tr className="bg-fundo font-semibold">
                  <th scope="row" className="py-2 pr-3 text-left">= Capital operacional líquido</th>
                  {a.posicoes.map((p) => <td key={p.id} className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{moeda(p.capital)}</td>)}
                </tr>
              </tbody>
            </table>
            {a.posicoes.map((p) => (
              <p key={p.id} className="mt-2 text-xs text-suave">
                <span className="mr-1.5 inline-block align-middle"><SeloQualidade status={p.status} /></span>
                Critério: {p.criterio} Origem: {p.origem}. Responsável: {p.responsavel}. Referência: {dataBR(p.dataReferencia)}.
                {p.faltantes.length ? <span className="block text-negativo">Falta: {p.faltantes.join("; ")}</span> : null}
              </p>
            ))}
          </div>
        ) : null}
        <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Posições de capital cadastradas</caption>
            <thead>
              <tr className="border-b border-borda text-left text-xs text-suave">
                <th scope="col" className="py-2 pr-3 font-medium">Mês</th>
                <th scope="col" className="py-2 pr-3 font-medium">Posição</th>
                <th scope="col" className="py-2 pr-3 font-medium">Modo</th>
                <th scope="col" className="py-2 pr-3 font-medium">Qualidade</th>
                <th scope="col" className="py-2 pr-3 font-medium">Situação</th>
                <th scope="col" className="py-2 font-medium"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {registros.map((r) => (
                <tr key={r.id} className={cn("border-b border-borda/60 last:border-0", !r.ativo && "text-suave")}>
                  <th scope="row" className="py-2 pr-3 text-left font-normal">{dataBR(r.competencia).slice(3)}</th>
                  <td className="py-2 pr-3">{MOMENTOS[r.momento]}</td>
                  <td className="py-2 pr-3">{r.modo === "detalhado" ? "Por componente" : "Consolidado"}</td>
                  <td className="py-2 pr-3"><SeloQualidade status={r.status} /></td>
                  <td className="py-2 pr-3">{r.ativo ? "Ativa" : "Arquivada"}</td>
                  <td className="py-2">
                    <div className="flex justify-end gap-1">
                      {r.ativo ? <Link href={`/inteligencia/rentabilidade?editar=${r.id}${a ? `&projecao=${a.projecao.id}` : ""}#capital`} className={classesBotao("fantasma")} aria-label={`Editar capital de ${dataBR(r.competencia).slice(3)} (${MOMENTOS[r.momento]})`}>Editar</Link> : null}
                      <AcaoConfirmada
                        acao={arquivar.bind(null, "capital", r.id, !r.ativo)}
                        rotulo={r.ativo ? "Arquivar" : "Reativar"}
                        rotuloAcessivel={`${r.ativo ? "Arquivar" : "Reativar"} capital de ${dataBR(r.competencia).slice(3)}`}
                        icone={r.ativo ? <Archive className="size-4" aria-hidden /> : <ArchiveRestore className="size-4" aria-hidden />}
                        pergunta={`Arquivar o capital de ${dataBR(r.competencia).slice(3)}?`}
                        rotuloConfirmar="Confirmar arquivamento"
                        perigosa={r.ativo}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-col gap-1">
          <Nota>Componentes: {CAMPOS_CAPITAL.map((c) => c.rotulo.toLowerCase()).join(", ")}. Dívidas financeiras não entram como passivo operacional.</Nota>
        </div>
      </Card>
    </>
  );
}
