import { Card, CabecalhoCard } from "@/components/ui/card";
import { Rotulo, Selecao } from "@/components/ui/campo";
import { classesBotao } from "@/components/ui/botao";
import { dataBR, moeda, percentual } from "@/components/analise/formato";
import { GraficoEvolucaoCustos, type PontoCusto } from "@/components/dre/graficos-dre";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listarProdutos } from "@/modules/analise/precificacao";
import { evolucaoCustosProduto } from "@/modules/analise/resultado";
import { type Busca } from "@/modules/analise/parametros-url";

/**
 * F10-R05: evolução dos custos registrados de uma bateria, no módulo
 * Histórico de custos. Só registros cadastrados: nenhuma lacuna é preenchida.
 */
export async function EvolucaoCustos({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return null;
  const busca = await searchParams;
  const pedido = typeof busca.produto === "string" ? busca.produto : undefined;
  const client = await createSupabaseServerClient();
  const produtos = await listarProdutos(client);
  const produtoId = (pedido && produtos.some((p) => p.id === pedido) ? pedido : undefined) ?? produtos.find((p) => p.codigo === "VOL-60")?.id ?? produtos[0]?.id;
  const evolucao = produtoId ? await evolucaoCustosProduto(client, produtoId) : [];

  // Gráfico: em cada data de vigência registrada, o custo vigente de cada tipo (último registro até a data).
  const datas = [...new Set(evolucao.map((e) => e.vigenciaInicio))].sort();
  const vigente = (tipo: "aquisicao" | "reposicao", data: string) =>
    evolucao.filter((e) => e.tipo === tipo && e.vigenciaInicio <= data).at(-1)?.custo ?? null;
  const pontosCusto: PontoCusto[] = datas.map((d) => ({
    data: d,
    dataTexto: dataBR(d),
    aquisicao: vigente("aquisicao", d),
    reposicao: vigente("reposicao", d),
    aquisicaoTexto: moeda(vigente("aquisicao", d)),
    reposicaoTexto: moeda(vigente("reposicao", d)),
  }));

  return (
    <Card className="mb-6 p-5" id="evolucao-custos">
      <CabecalhoCard
        titulo="Evolução dos custos registrados"
        descricao="Histórico de custos de aquisição e de reposição da bateria. Só registros cadastrados: nenhuma lacuna é preenchida."
      />
      <form method="get" action="/cadastros/custos#evolucao-custos" className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <Rotulo htmlFor="produto">Bateria</Rotulo>
          <Selecao id="produto" name="produto" defaultValue={produtoId}>
            {produtos.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.marca} {p.modelo}</option>)}
          </Selecao>
        </div>
        <button type="submit" className={classesBotao("secundario")}>Ver histórico</button>
      </form>
      {evolucao.length === 0 ? (
        <p className="mt-4 text-sm text-suave">Nenhum custo registrado para esta bateria.</p>
      ) : (
        <div className="mt-4 grid gap-6 xl:grid-cols-2">
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <caption className="sr-only">Histórico registrado de custos</caption>
              <thead>
                <tr className="border-b border-borda text-left text-xs text-suave">
                  <th scope="col" className="py-2 pr-3 font-medium">Tipo</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Vigência a partir de</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Custo</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Variação</th>
                  <th scope="col" className="py-2 text-right font-medium">Variação %</th>
                </tr>
              </thead>
              <tbody>
                {evolucao.map((e) => (
                  <tr key={`${e.tipo}-${e.vigenciaInicio}`} className="border-b border-borda/60 last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">{e.tipo === "aquisicao" ? "Aquisição" : "Reposição"}</th>
                    <td className="py-2 pr-3">{dataBR(e.vigenciaInicio)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{moeda(e.custo)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{moeda(e.variacao)}</td>
                    <td className="py-2 text-right tabular-nums">{percentual(e.variacaoPercentual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Custo vigente em cada nova vigência</p>
            <GraficoEvolucaoCustos dados={pontosCusto} />
          </div>
        </div>
      )}
    </Card>
  );
}
