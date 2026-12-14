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
import { type AnaliseProduto, type CenarioDesconto, analisarProduto, listarCondicoes, listarProdutos } from "@/modules/analise/precificacao";
import { hojeSP } from "@/modules/cadastros/formatar";
import { CLASSIFICACOES } from "@/modules/pricing-engine";
import { Aviso, CartaoIndicador, Linha, Nota, QualidadeCurta, TOM_CLASSIFICACAO } from "./blocos";
import { FormularioFiltros } from "./filtros";
import { moeda, percentual } from "./formato";
import { MemoriaCalculo } from "./memoria";
import { PaginaVendedor } from "./pagina-vendedor";

export async function PaginaSimulador({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  const busca = await searchParams;
  // Seção 10: o Vendedor recebe outra tela, alimentada só pela projeção comercial.
  if (!podeVerFinanceiro(usuario.papel)) return <PaginaVendedor busca={busca} />;

  const filtros = lerFiltros(busca, hojeSP());
  const client = await createSupabaseServerClient();
  const [produtos, condicoes] = await Promise.all([listarProdutos(client), listarCondicoes(client, filtros.data)]);
  const produtoId = filtros.produtoId ?? produtos.find((p) => p.ativo)?.id ?? produtos[0]?.id;
  let a: AnaliseProduto | null = null;
  let erro: string | null = null;
  if (produtoId) {
    try {
      a = await analisarProduto(client, {
        produtoId, data: filtros.data, base: filtros.base, condicao: filtros.condicao,
        desconto: filtros.desconto, precoNegociado: filtros.precoNegociado, devolucao: filtros.devolucao,
      });
    } catch (e) {
      erro = e instanceof Error ? e.message : "Falha ao simular.";
    }
  }

  const atalho = (pct: string) => {
    const q = new URLSearchParams();
    if (produtoId) q.set("produto", produtoId);
    q.set("data", filtros.data);
    if (a) q.set("base", a.contexto.baseCusto);
    if (a) q.set("condicao", a.contexto.condicao);
    q.set("desconto", pct);
    if (!filtros.devolucao) q.set("devolucao", "nao");
    return `/inteligencia/simulador?${q.toString()}`;
  };

  return (
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="Simulador comercial"
        descricao="Veja o efeito de um desconto, da condição de pagamento e da devolução da bateria usada antes de fechar a venda. O preço cadastrado nunca é alterado."
        acoes={<AvisoFicticio />}
      />
      {produtoId ? (
        <FormularioFiltros
          acao="/inteligencia/simulador"
          produtos={produtos}
          condicoes={condicoes}
          filtros={filtros}
          produtoId={produtoId}
          base={a?.contexto.baseCusto ?? filtros.base ?? "aquisicao"}
          condicao={a?.contexto.condicao ?? filtros.condicao ?? ""}
          simulador
        />
      ) : (
        <Aviso tom="neutro" titulo="Nenhuma bateria cadastrada" />
      )}
      <nav aria-label="Atalhos de desconto" className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-sm text-suave">Atalhos:</span>
        {[["0", "Sem desconto"], ["7", "7%"], ["10", "10%"]].map(([pct, rot]) => (
          <Link key={pct} href={atalho(pct!)} className={classesBotao("secundario", "sm")}>
            {rot}
          </Link>
        ))}
        <span className="text-xs text-suave">Para outro valor, digite o desconto ou o preço negociado acima.</span>
      </nav>
      {filtros.erros.map((e) => (
        <div key={e} className="mb-4"><Aviso tom="atencao" titulo={e} papel="note" /></div>
      ))}
      {erro ? <Aviso tom="negativo" titulo="Não foi possível simular">{erro}</Aviso> : null}
      {a ? <Resultado a={a} /> : null}
    </>
  );
}

function Resultado({ a }: { a: AnaliseProduto }) {
  const s = a.simulacao;
  const c = s.principal;
  const bu = s.bateriaUsada;
  const total = s.devolucao ? bu.comDevolucao?.receita ?? c.precoCobrado : bu.semDevolucao?.receita ?? null;
  const cls = CLASSIFICACOES[c.classificacao];
  return (
    <div className="flex flex-col gap-6">
      {s.erroPrecoNegociado ? <Aviso tom="atencao" titulo="Preço negociado não usado">{s.erroPrecoNegociado} A simulação usa o desconto informado.</Aviso> : null}

      <section aria-label="Resultado da simulação" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoIndicador titulo="Preço da bateria nova" valor={moeda(c.precoCobrado)} ajuda={`Tabela ${moeda(a.preco.precoTabela)} com ${percentual(c.descontoEfetivo)} de desconto efetivo.`} qualidade={c.qualidade.venda} />
        <CartaoIndicador
          titulo="Total cobrado do cliente"
          valor={moeda(total)}
          ajuda={s.devolucao ? "Cliente devolve a bateria usada: sem adicional." : `Inclui o adicional de ${moeda(bu.adicional)} pela não devolução (sem desconto).`}
          qualidade={s.devolucao ? bu.indicadores.comDevolucao : bu.indicadores.semDevolucao}
        />
        <CartaoIndicador
          titulo="Margem de contribuição da bateria nova"
          valor={moeda(c.margemContribuicao)}
          destaque={<p className="text-sm font-medium tabular-nums text-suave">{percentual(c.margemContribuicaoPercentual)} do preço</p>}
          ajuda="Sobra de cada venda depois do custo e das despesas variáveis. Não inclui a bateria usada."
          qualidade={c.qualidade.venda}
        />
        <CartaoIndicador titulo="Resultado operacional estimado" valor={moeda(c.resultadoOperacional)} ajuda="Contribuição menos o rateio estimado das despesas fixas. Não é lucro líquido." qualidade={c.qualidade.operacional} />
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <Aviso tom={TOM_CLASSIFICACAO[c.classificacao]} titulo={`Cenário: ${cls.titulo}`}>{cls.explicacao}</Aviso>
        {c.foraDaPolitica ? (
          <Aviso tom="atencao" titulo="Desconto fora da política comercial">
            O Vendedor pode praticar sozinho até {moeda(c.precoMinimoVendedor)}. Abaixo disso, só com autorização do gestor. Dados fictícios: não é autorização de venda real.
          </Aviso>
        ) : (
          <Aviso tom="positivo" titulo="Dentro da política demonstrativa">Dados fictícios: não é autorização de venda real.</Aviso>
        )}
      </div>

      <Card>
        <CabecalhoCard titulo="Detalhe da venda simulada" descricao={s.descontoOrigem === "preco_negociado" ? `Desconto calculado pelo motor a partir do preço negociado de ${moeda(s.precoNegociado)}.` : "Desconto informado sobre o preço de tabela."} />
        <dl className="grid gap-x-8 px-5 py-2 md:grid-cols-2">
          <Linha rotulo="Preço de tabela" valor={moeda(a.preco.precoTabela)} />
          <Linha rotulo="Desconto informado" valor={percentual(s.desconto)} />
          <Linha rotulo="Desconto em reais" valor={moeda(c.descontoReais)} />
          <Linha rotulo="Desconto efetivo (após arredondar ao centavo)" valor={percentual(c.descontoEfetivo)} />
          <Linha rotulo="Despesas variáveis da venda" ajuda="Tributos, despesas variáveis e taxa da condição" valor={moeda(c.despesasVariaveis)} />
          <Linha rotulo="Adicional sem devolução" valor={s.devolucao ? "Não se aplica" : moeda(bu.adicional)} />
          <Linha rotulo="Redução da contribuição" ajuda="Em relação à venda sem desconto na condição de referência" valor={`${moeda(c.reducaoMargem)} (${percentual(c.perdaMargem)})`} forte />
          <Linha rotulo="Volume adicional para manter a contribuição total" valor={c.volumeAdicional !== null ? `+${percentual(c.volumeAdicional)} de unidades` : <span className="text-xs">{c.volumeExplicacao}</span>} forte />
        </dl>
      </Card>

      <Cenarios cenarios={s.cenarios} />
      <Pagamentos a={a} />
      <BateriaUsada a={a} />
      <MemoriaCalculo a={a} />
    </div>
  );
}

const SELO_TOM = { positivo: "verde", atencao: "ambar", negativo: "vermelho", neutro: "neutro" } as const;

function Cenarios({ cenarios }: { cenarios: CenarioDesconto[] }) {
  const dez = cenarios.find((c) => c.desconto === "0.10");
  const linhas: Array<[string, (c: CenarioDesconto) => string]> = [
    ["Preço cobrado", (c) => moeda(c.precoCobrado)],
    ["Desconto em reais", (c) => moeda(c.descontoReais)],
    ["Margem de contribuição", (c) => moeda(c.margemContribuicao)],
    ["Margem de contribuição %", (c) => percentual(c.margemContribuicaoPercentual)],
    ["Redução da contribuição", (c) => `${moeda(c.reducaoMargem)} (${percentual(c.perdaMargem)})`],
    ["Volume adicional necessário", (c) => (c.volumeAdicional !== null ? `+${percentual(c.volumeAdicional)}` : "Não compensável")],
    ["Resultado operacional estimado", (c) => moeda(c.resultadoOperacional)],
  ];
  return (
    <Card>
      <CabecalhoCard titulo="Comparação de cenários" descricao="Mesmos parâmetros, base de custo e condição de pagamento; muda só o desconto." />
      <div className="overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">Comparação de descontos</caption>
          <thead className="text-left text-xs text-suave">
            <tr>
              <th scope="col" className="py-1 font-medium">Indicador</th>
              {cenarios.map((c) => <th key={c.rotulo} scope="col" className="py-1 text-right font-medium">{c.rotulo}</th>)}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {linhas.map(([rotulo, f]) => (
              <tr key={rotulo} className="border-t border-borda/60">
                <th scope="row" className="w-48 py-2 text-left font-normal whitespace-nowrap text-suave">{rotulo}</th>
                {cenarios.map((c) => <td key={c.rotulo} className="py-2 text-right">{f(c)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-borda/60">
              <th scope="row" className="py-2 text-left font-normal text-suave">Situação</th>
              {cenarios.map((c) => (
                <td key={c.rotulo} className="py-2 text-right">
                  <span className="inline-flex flex-col items-end gap-1">
                    <Selo tom={SELO_TOM[TOM_CLASSIFICACAO[c.classificacao]]}>{CLASSIFICACOES[c.classificacao].titulo}</Selo>
                    {c.foraDaPolitica ? <Selo tom="ambar">Fora da política</Selo> : null}
                  </span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        {dez && dez.perdaMargem !== null ? (
          <p className="mt-3 rounded-md bg-primaria-clara px-3 py-2 text-sm text-primaria-escura">
            Um desconto de 10% no preço reduz a margem de contribuição em {percentual(dez.perdaMargem)}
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
      <CabecalhoCard titulo="Condições de pagamento" descricao={`Mesmo desconto (${percentual(a.simulacao.desconto)}) e mesma base de custo. Diferença em relação à condição de referência da política.`} />
      <div className="overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Comparação de condições de pagamento</caption>
          <thead className="text-left text-xs text-suave">
            <tr>
              <th scope="col" className="py-1 font-medium">Condição</th>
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
            A taxa de cada condição já inclui a antecipação; nenhum custo financeiro extra é somado.
          </Nota>
          <Nota>As taxas são fictícias e não representam contratos reais.</Nota>
        </div>
      </div>
    </Card>
  );
}

function BateriaUsada({ a }: { a: AnaliseProduto }) {
  const bu = a.simulacao.bateriaUsada;
  return (
    <Card>
      <CabecalhoCard titulo="Bateria usada: com e sem devolução" descricao="O desconto vale só para a bateria nova. O adicional pela não devolução nunca recebe desconto (H-02, confirmada)." />
      <div className="grid gap-6 px-5 py-4 lg:grid-cols-3">
        <div>
          <h3 className="mb-1 text-sm font-semibold">Com devolução</h3>
          <dl>
            <Linha rotulo="Bateria nova" valor={moeda(bu.precoBateriaNova)} />
            <Linha rotulo="Total cobrado do cliente" valor={moeda(bu.comDevolucao?.receita)} forte />
            <Linha rotulo="Benefício econômico da usada" ajuda="Recebido em mercadoria (sucata), não em dinheiro" valor={moeda(bu.beneficio)} />
            <Linha rotulo="Contribuição econômica estimada" valor={moeda(bu.comDevolucao?.margemContribuicao)} forte />
          </dl>
          <QualidadeCurta q={bu.indicadores.comDevolucao} />
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold">Sem devolução</h3>
          <dl>
            <Linha rotulo="Bateria nova" valor={moeda(bu.precoBateriaNova)} />
            <Linha rotulo="Adicional (sem desconto)" valor={moeda(bu.adicional)} />
            <Linha rotulo="Total cobrado do cliente" valor={moeda(bu.semDevolucao?.receita)} forte />
            <Linha rotulo="Despesas sobre o adicional" valor={percentual(bu.percentualDespesasAdicional)} />
            <Linha rotulo="Contribuição econômica estimada" valor={moeda(bu.semDevolucao?.margemContribuicao)} forte />
          </dl>
          <QualidadeCurta q={bu.indicadores.semDevolucao} />
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold">Comparação</h3>
          <dl>
            <Linha rotulo="Diferença de contribuição (sem − com)" valor={moeda(bu.diferencaMargem)} forte />
            <Linha rotulo="Adicional cadastrado" valor={moeda(bu.adicional)} />
            <Linha rotulo="Adicional mínimo para compensar o benefício" ajuda="Benefício ÷ (1 − despesas sobre o adicional), para cima" valor={moeda(bu.adicionalMinimo)} />
          </dl>
          {bu.adicionalCompensa === null ? null : bu.adicionalCompensa ? (
            <Aviso tom="positivo" titulo="O adicional cobre o benefício que se deixa de receber" />
          ) : (
            <Aviso tom="atencao" titulo="O adicional não cobre o benefício que se deixa de receber" />
          )}
          <QualidadeCurta q={bu.indicadores.comparacao} />
        </div>
      </div>
      <div className="space-y-1 px-5 pb-4">
        <Nota>
          Contribuição econômica = margem de contribuição da bateria nova + benefício da usada (com devolução) ou + adicional líquido (sem devolução).
          É diferente da margem de contribuição da bateria nova mostrada acima, e o benefício fica fora do preço-alvo (RN-B03).
        </Nota>
        {bu.erros.length > 0 ? <Aviso tom="negativo" titulo="Inconsistências">{bu.erros.join(" ")}</Aviso> : null}
      </div>
    </Card>
  );
}
