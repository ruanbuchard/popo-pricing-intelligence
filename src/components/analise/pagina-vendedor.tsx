import { Calculator } from "lucide-react";
import { CabecalhoPagina } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Botao } from "@/components/ui/botao";
import { Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { type SimulacaoComercial, carregarVisaoComercial, simularComercial } from "@/modules/analise/comercial";
import { type Busca, lerFiltros } from "@/modules/analise/parametros-url";
import { hojeSP } from "@/modules/cadastros/formatar";
import { Aviso, CartaoIndicador, Linha, Nota } from "./blocos";
import { moeda, percentual } from "./formato";

const TOM = { dentro_politica: "positivo", autorizacao_gestor: "atencao", dados_insuficientes: "neutro" } as const;

/**
 * Seção 10: visão do Vendedor. Usa SÓ a projeção comercial (funções comercial_*
 * do banco). Nenhum custo, margem, despesa ou benefício é consultado aqui, então
 * nada disso chega ao navegador, nem escondido no HTML.
 */
export async function PaginaVendedor({ busca }: { busca: Busca }) {
  const hoje = hojeSP();
  const filtros = lerFiltros(busca, hoje);
  const client = await createSupabaseServerClient();
  const visao = await carregarVisaoComercial(client, hoje);
  const produto = visao.produtos.find((p) => p.id === filtros.produtoId) ?? visao.produtos[0];
  const sim: SimulacaoComercial | null = produto ? simularComercial(visao, produto, filtros.desconto, filtros.devolucao) : null;

  return (
    <>
      <CabecalhoPagina
        grupo="Balcão"
        titulo="Consulta de preço"
        descricao="Preço de tabela, desconto e adicional da bateria usada. Se o desconto passar do seu limite, peça autorização ao gestor."
        acoes={<AvisoFicticio />}
      />
      <div className="mb-6">
        <Aviso tom="neutro" titulo="Funcionalidade futura, fora do foco atual do MVP" papel="note">
          O MVP é voltado ao proprietário e ao gestor financeiro. Esta consulta comercial foi preservada com todas as restrições de segurança
          e será retomada numa fase futura, junto com a autorização de descontos.
        </Aviso>
      </div>
      <Card className="mb-6 p-4">
        <form method="get" action="/inteligencia/simulador" aria-label="Consulta de preço" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Rotulo htmlFor="vend-produto">Bateria</Rotulo>
            <Selecao id="vend-produto" name="produto" defaultValue={produto?.id}>
              {visao.produtos.map((p) => (
                <option key={p.id} value={p.id}>{p.codigo} · {p.marca} {p.modelo}</option>
              ))}
            </Selecao>
          </div>
          <div>
            <Rotulo htmlFor="vend-desconto">Desconto pretendido (%)</Rotulo>
            <Entrada id="vend-desconto" name="desconto" inputMode="decimal" placeholder="Ex.: 5" defaultValue={filtros.descontoTexto} />
          </div>
          <div>
            <Rotulo htmlFor="vend-devolucao">Bateria usada</Rotulo>
            <Selecao id="vend-devolucao" name="devolucao" defaultValue={filtros.devolucao ? "sim" : "nao"}>
              <option value="sim">Cliente devolve a usada</option>
              <option value="nao">Cliente não devolve (cobra adicional)</option>
            </Selecao>
          </div>
          <div className="flex items-end">
            <Botao type="submit" className="w-full"><Calculator className="size-4" aria-hidden />Calcular</Botao>
          </div>
        </form>
      </Card>
      {filtros.erros.map((e) => <div key={e} className="mb-4"><Aviso tom="atencao" titulo={e} papel="note" /></div>)}
      {!produto || !sim ? (
        <Aviso tom="neutro" titulo="Nenhuma bateria ativa disponível" />
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-label="Resultado da consulta" className="grid gap-4 sm:grid-cols-3">
            <CartaoIndicador titulo="Preço de tabela" valor={moeda(sim.precoTabela ?? produto.precoTabela)} ajuda={`${produto.marca} ${produto.modelo}, com devolução da usada.`} />
            <CartaoIndicador titulo="Preço com desconto" valor={moeda(sim.precoCobrado)} ajuda={`Desconto de ${moeda(sim.descontoReais)} (${percentual(sim.descontoEfetivo)}).`} />
            <CartaoIndicador titulo="Total a cobrar" valor={moeda(sim.totalCobrado)} ajuda={filtros.devolucao ? "Sem adicional: o cliente devolve a usada." : `Inclui o adicional de ${moeda(sim.adicional)}, que não tem desconto.`} />
          </section>
          <Aviso tom={TOM[sim.situacao]} titulo={sim.situacaoTitulo}>
            {sim.situacaoExplicacao}
            {sim.motivos.length > 0 ? ` ${sim.motivos.join(" ")}` : ""}
          </Aviso>
          <Card>
            <CabecalhoCard titulo="Regras comerciais" />
            <dl className="px-5 py-2">
              <Linha rotulo="Seu limite de desconto" valor={visao.limiteVendedor === null ? "Não configurado" : percentual(visao.limiteVendedor)} />
              <Linha rotulo="Menor preço que você pode praticar sozinho" valor={moeda(sim.precoMinimoAutorizado)} forte />
              <Linha rotulo="Adicional se o cliente não devolver a usada" valor={produto.adicional === null ? "Não cadastrado" : moeda(produto.adicional)} />
            </dl>
            <div className="px-5 pb-4">
              <Nota>O desconto vale só para a bateria nova. O adicional pela não devolução nunca tem desconto.</Nota>
            </div>
          </Card>
          <Card>
            <CabecalhoCard titulo="Condições de pagamento aceitas" />
            <ul className="grid gap-2 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
              {visao.condicoes.map((c) => (
                <li key={c.codigo} className="rounded-md border border-borda px-3 py-2 text-sm">
                  {c.nome}
                  {c.parcelas > 1 ? <span className="text-suave"> · {c.parcelas} parcelas</span> : null}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}
