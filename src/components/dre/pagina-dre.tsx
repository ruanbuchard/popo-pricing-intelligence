import Link from "next/link";
import { CabecalhoPagina, AcessoRestrito } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Aviso, CartaoIndicador, Nota } from "@/components/analise/blocos";
import { dataBR, moeda, percentual, AUSENTE } from "@/components/analise/formato";
import { classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { SeloQualidade } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { type Busca } from "@/modules/analise/parametros-url";
import { listarProdutos } from "@/modules/analise/precificacao";
import {
  type AnaliseDRE,
  type ChaveAjuste,
  type DRETexto,
  type FiltrosDRE,
  CHAVES_AJUSTE,
  PARAMETRO_AJUSTE,
  analisarProjecaoDRE,
  evolucaoCustosProduto,
  lerFiltrosDRE,
} from "@/modules/analise/resultado";
import { ROTULOS_AJUSTES } from "@/modules/pricing-engine";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { estadoIA } from "@/modules/ia/config";
import { GraficoEvolucaoCustos, GraficoSensibilidade, type PontoCusto } from "./graficos-dre";

const AJUDA: Record<string, string> = {
  faturamento: "Receita bruta menos descontos previstos. Base dos percentuais gerenciais.",
  margemContribuicao: "Faturamento menos tributos, CMV, despesas variáveis e taxas de recebimento.",
  despesasFixas: "Despesas fixas do segmento de baterias, deduzidas uma única vez.",
  resultadoOperacional: "Margem de contribuição menos despesas fixas. Não é lucro líquido.",
  margemOperacional: "Resultado operacional ÷ faturamento projetado.",
  pontoEquilibrio: "Faturamento mensal em que o resultado operacional é zero, mantida a composição de vendas.",
  margemSeguranca: "Quanto o faturamento projetado pode cair antes do prejuízo operacional. Não é garantia.",
};

function linhaValor(d: DRETexto, chave: string) {
  return d.linhas.find((l) => l.chave === chave)?.valor ?? null;
}

function sinal(v: string | null) {
  return v !== null && v.startsWith("-");
}

function TabelaDRE({ d }: { d: DRETexto }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">DRE gerencial projetada</caption>
        <thead>
          <tr className="border-b border-borda text-left text-xs text-suave">
            <th scope="col" className="py-2 pr-3 font-medium">Linha</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Valor</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">% do faturamento</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">% da receita líquida</th>
            <th scope="col" className="py-2 font-medium">Origem e qualidade</th>
          </tr>
        </thead>
        <tbody>
          {d.linhas.map((l) => (
            <tr key={l.chave} className={cn("border-b border-borda/60 last:border-0", l.tipo === "subtotal" && "bg-fundo font-semibold")}>
              <th scope="row" className={cn("py-2 pr-3 text-left font-normal", l.tipo === "subtotal" && "font-semibold", l.tipo === "deducao" && "pl-4")}>
                {l.rotulo}
              </th>
              <td className={cn("py-2 pr-3 text-right tabular-nums whitespace-nowrap", sinal(l.valor) && "text-negativo")}>{moeda(l.valor)}</td>
              <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap text-suave">{percentual(l.percentualFaturamento)}</td>
              <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap text-suave">{percentual(l.percentualReceitaLiquida)}</td>
              <td className="py-2 text-xs text-suave">
                <span className="mr-1.5 inline-block align-middle"><SeloQualidade status={l.status} /></span>
                {l.origem}
                {l.faltantes.length ? <span className="block text-negativo">Falta: {l.faltantes.join("; ")}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Indicadores({ a }: { a: AnaliseDRE }) {
  const i = a.dre.indicadores;
  const fixas = linhaValor(a.dre, "despesasFixas");
  return (
    <section aria-label="Visão executiva" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CartaoIndicador titulo="Receita projetada (faturamento)" valor={moeda(i.faturamento.valor)} ajuda={AJUDA.faturamento!} qualidade={i.faturamento.qualidade} />
      <CartaoIndicador
        titulo="Margem de contribuição"
        valor={moeda(i.margemContribuicao.valor)}
        ajuda={`${percentual(i.margemContribuicaoPercentual.valor)} do faturamento. ${AJUDA.margemContribuicao}`}
        qualidade={i.margemContribuicao.qualidade}
      />
      <CartaoIndicador titulo="Despesas fixas do segmento" valor={moeda(fixas)} ajuda={AJUDA.despesasFixas!} />
      <CartaoIndicador
        titulo="Resultado operacional projetado"
        valor={moeda(i.resultadoOperacional.valor)}
        ajuda={`Margem operacional: ${percentual(i.margemOperacional.valor)}. ${AJUDA.resultadoOperacional}`}
        qualidade={i.resultadoOperacional.qualidade}
      />
      <CartaoIndicador
        titulo="Ponto de equilíbrio mensal"
        valor={moeda(i.pontoEquilibrio.valor)}
        ajuda={i.pontoEquilibrio.motivo ?? AJUDA.pontoEquilibrio!}
        qualidade={i.pontoEquilibrio.qualidade}
      />
      <CartaoIndicador
        titulo="Margem de segurança"
        valor={percentual(i.margemSegurancaPercentual.valor)}
        ajuda={`Folga sobre o equilíbrio: ${moeda(i.margemSeguranca.valor)}. ${i.margemSeguranca.motivo ?? AJUDA.margemSeguranca}`}
        qualidade={i.margemSegurancaPercentual.qualidade}
      />
    </section>
  );
}

function Simulador({ a, f, projecaoId }: { a: AnaliseDRE; f: FiltrosDRE; projecaoId: string }) {
  const s = a.simulacao;
  return (
    <Card className="mb-6 p-5" id="simulador">
      <CabecalhoCard
        titulo="Simulador de resultado empresarial"
        descricao="Informe variações em % sobre a projeção. Nada é gravado: os cadastros e a projeção não mudam. Preço, quantidade e faturamento são alavancas diferentes."
      />
      <form method="get" action="/inteligencia/dre#simulador" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="projecao" value={projecaoId} />
        {f.produto ? <input type="hidden" name="produto" value={f.produto} /> : null}
        {CHAVES_AJUSTE.map((k: ChaveAjuste) => (
          <div key={k}>
            <Rotulo htmlFor={`aj-${k}`}>{ROTULOS_AJUSTES[k]} (%)</Rotulo>
            <Entrada id={`aj-${k}`} name={PARAMETRO_AJUSTE[k]} inputMode="decimal" placeholder="0" defaultValue={f.digitado[k] ?? ""} />
          </div>
        ))}
        <div className="flex items-end gap-2">
          <button type="submit" className={classesBotao()}>Simular</button>
          <Link href={`/inteligencia/dre?projecao=${projecaoId}#simulador`} className={classesBotao("secundario")}>Limpar</Link>
        </div>
      </form>
      <div className="mt-3 flex flex-col gap-1">
        <Nota>Faturamento (volume) e quantidade têm o mesmo efeito: use só um deles. Preço muda a receita sem mudar quantidades nem custos.</Nota>
        <Nota>Um aumento de preço não garante o mesmo volume de vendas: o simulador mostra o efeito com quantidades constantes.</Nota>
      </div>
      {f.erros.length ? (
        <div className="mt-4"><Aviso tom="negativo" titulo="Revise as variações">{f.erros.join(" ")}</Aviso></div>
      ) : null}
      {s ? (
        <div className="mt-5">
          {s.erros.length ? <div className="mb-3"><Aviso tom="negativo" titulo="Simulação não calculada">{s.erros.join(" ")}</Aviso></div> : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Cenário inicial e cenário simulado</caption>
              <thead>
                <tr className="border-b border-borda text-left text-xs text-suave">
                  <th scope="col" className="py-2 pr-3 font-medium">Indicador</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Cenário inicial</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Cenário simulado</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Diferença</th>
                  <th scope="col" className="py-2 text-right font-medium">Variação</th>
                </tr>
              </thead>
              <tbody>
                {s.diferencas.map((d) => {
                  const fmt = d.emPontosPercentuais ? percentual : moeda;
                  return (
                    <tr key={d.chave} className="border-b border-borda/60 last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">{d.rotulo}</th>
                      <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{fmt(d.inicial)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap font-medium">{fmt(d.simulado)}</td>
                      <td className={cn("py-2 pr-3 text-right tabular-nums whitespace-nowrap", sinal(d.diferenca) && "text-negativo")}>
                        {d.diferenca === null ? AUSENTE : d.emPontosPercentuais ? `${percentual(d.diferenca)} (p.p.)` : moeda(d.diferenca)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-suave">{d.emPontosPercentuais ? AUSENTE : percentual(d.variacaoPercentual)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {s.premissas.length ? (
            <ul className="mt-3 list-disc pl-5 text-xs text-suave" aria-label="Premissas da simulação">
              {s.premissas.map((p) => <li key={p}>{p}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function Sensibilidade({ a }: { a: AnaliseDRE }) {
  return (
    <Card className="mb-6 p-5" id="sensibilidade">
      <CabecalhoCard
        titulo="Análise de sensibilidade"
        descricao="Cenários rápidos calculados pelo motor sobre a mesma projeção. São hipóteses, não previsões."
      />
      <div className="mt-4 flex flex-col gap-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Resultado por cenário de sensibilidade</caption>
            <thead>
              <tr className="border-b border-borda text-left text-xs text-suave">
                <th scope="col" className="py-2 pr-3 font-medium">Cenário</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Faturamento</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Resultado operacional</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Margem operacional</th>
                <th scope="col" className="py-2 text-right font-medium">Margem de segurança</th>
              </tr>
            </thead>
            <tbody>
              {a.sensibilidade.map((c) => (
                <tr key={c.codigo} className={cn("border-b border-borda/60 last:border-0", c.codigo === "base" && "bg-fundo font-medium")}>
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {c.rotulo}
                    <span className="block text-xs text-suave">Constantes: {c.constantes}</span>
                  </th>
                  <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{moeda(c.faturamento)}</td>
                  <td className={cn("py-2 pr-3 text-right tabular-nums whitespace-nowrap", sinal(c.resultadoOperacional) && "text-negativo")}>{moeda(c.resultadoOperacional)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{percentual(c.margemOperacional)}</td>
                  <td className={cn("py-2 text-right tabular-nums", sinal(c.margemSegurancaPercentual) && "text-negativo")}>
                    {c.margemSegurancaPercentual === null ? (c.motivo ? "sem equilíbrio" : AUSENTE) : percentual(c.margemSegurancaPercentual)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium">Resultado operacional por cenário</p>
          <GraficoSensibilidade
            dados={a.sensibilidade.map((c) => ({
              rotulo: c.rotulo,
              resultado: c.resultadoOperacional,
              resultadoTexto: moeda(c.resultadoOperacional),
              margemTexto: percentual(c.margemOperacional),
            }))}
          />
        </div>
      </div>
    </Card>
  );
}

function Composicao({ a }: { a: AnaliseDRE }) {
  if (a.projecao.modo !== "composicao") {
    return (
      <Nota>
        Projeção agregada: os valores foram informados pelo gestor e não decorrem automaticamente dos produtos do catálogo. A margem global
        vem desses totais, nunca da média simples das margens do catálogo.
      </Nota>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="overflow-x-auto lg:col-span-2">
        <table className="w-full min-w-[480px] text-sm">
          <caption className="mb-2 text-left text-sm font-medium">Composição prevista de vendas</caption>
          <thead>
            <tr className="border-b border-borda text-left text-xs text-suave">
              <th scope="col" className="py-2 pr-3 font-medium">Bateria</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Quantidade</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Desconto</th>
              <th scope="col" className="py-2 font-medium">Preço e custo</th>
            </tr>
          </thead>
          <tbody>
            {a.itens.map((i) => (
              <tr key={i.codigo} className="border-b border-borda/60 last:border-0">
                <th scope="row" className="py-2 pr-3 text-left font-normal">{i.codigo}<span className="block text-xs text-suave">{i.descricao}</span></th>
                <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{i.quantidade.replace(/\.0+$/, "")}</td>
                <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{percentual(i.desconto)}</td>
                <td className="py-2 text-xs text-suave">
                  {i.precoInformado ? "Preço previsto" : "Preço de tabela vigente"} · {i.custoInformado ? "custo previsto" : "custo efetivo vigente"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <table className="w-full text-sm">
          <caption className="mb-2 text-left text-sm font-medium">Modalidades de recebimento</caption>
          <thead>
            <tr className="border-b border-borda text-left text-xs text-suave">
              <th scope="col" className="py-2 pr-3 font-medium">Modalidade</th>
              <th scope="col" className="py-2 text-right font-medium">Participação</th>
            </tr>
          </thead>
          <tbody>
            {a.modalidades.map((m) => (
              <tr key={m.codigo} className="border-b border-borda/60 last:border-0">
                <th scope="row" className="py-2 pr-3 text-left font-normal">{m.nome}</th>
                <td className="py-2 text-right tabular-nums">{percentual(m.participacao)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export async function PaginaDRE({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const busca = await searchParams;
  const f = lerFiltrosDRE(busca);
  const client = await createSupabaseServerClient();
  const [{ projecoes, analise: a }, produtos] = await Promise.all([analisarProjecaoDRE(client, f), listarProdutos(client)]);
  const produtoId = f.produto ?? produtos.find((p) => p.codigo === "VOL-60")?.id ?? produtos[0]?.id;
  const evolucao = produtoId ? await evolucaoCustosProduto(client, produtoId) : [];
  const ia = estadoIA();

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
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="DRE gerencial"
        descricao="Projeção mensal do resultado operacional do segmento de baterias: margem de contribuição global, ponto de equilíbrio, margem de segurança, simulações e sensibilidade. Visão gerencial, não demonstração contábil."
        acoes={<AvisoFicticio />}
      />
      {projecoes.length === 0 || !a ? (
        <Aviso tom="neutro" titulo="Nenhuma projeção cadastrada">
          Cadastre uma projeção de resultado (agregada ou por composição de vendas) para ver a DRE gerencial.
        </Aviso>
      ) : (
        <>
          <form method="get" action="/inteligencia/dre" className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <Rotulo htmlFor="projecao">Projeção</Rotulo>
              <Selecao id="projecao" name="projecao" defaultValue={a.projecao.id}>
                {projecoes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} · {p.nome} · {dataBR(p.competencia).slice(3)}
                  </option>
                ))}
              </Selecao>
            </div>
            <button type="submit" className={classesBotao("secundario")}>Ver projeção</button>
          </form>

          <div className="mb-6 flex flex-col gap-2">
            <Aviso tom="neutro" titulo={`Projeção para ${dataBR(a.projecao.competencia).slice(3)}: não é resultado realizado`} papel="note">
              {a.projecao.modo === "consolidado"
                ? "Modo agregado: receita, custos e despesas informados pelo gestor."
                : "Modo por composição de vendas: quantidades previstas × preços e custos vigentes na competência, com a composição das modalidades de recebimento."}{" "}
              {a.criterioDespesasFixas} Lucro líquido não é apresentado: faltam despesas financeiras, outras receitas e impostos sobre o lucro.
            </Aviso>
            {a.dre.erros.length ? <Aviso tom="negativo" titulo="Projeção com dados inválidos">{a.dre.erros.join(" ")}</Aviso> : null}
            {a.dre.avisos.map((t) => (
              <Aviso key={t} tom={/negativa|zero/.test(t) ? "atencao" : "neutro"} titulo={t} papel={/negativa|zero/.test(t) ? "status" : "note"} />
            ))}
          </div>

          <Indicadores a={a} />

          <Card className="mb-6 p-5" id="dre">
            <CabecalhoCard
              titulo="Demonstração do resultado projetada"
              descricao="Percentuais sobre o faturamento (receita bruta menos descontos), compatíveis com a precificação, e sobre a receita líquida."
            />
            <div className="mt-4"><TabelaDRE d={a.dre} /></div>
            <div className="mt-4"><Composicao a={a} /></div>
            <div className="mt-3 flex flex-col gap-1">
              <Nota>Ponto de equilíbrio = despesas fixas ÷ margem de contribuição global (%). Vale enquanto a composição de vendas e a estrutura de custos forem as desta projeção. É diferente do preço de equilíbrio de cada bateria.</Nota>
              <Nota>As despesas fixas entram uma única vez, em valor absoluto: o rateio percentual usado na precificação não é deduzido de novo aqui.</Nota>
            </div>
          </Card>

          <Simulador a={a} f={f} projecaoId={a.projecao.id} />
          <Sensibilidade a={a} />
          <div className="mb-6">
            <AnaliseIA
              tipo="dre"
              rotulo={a.simulacao ? "Interpretar DRE e simulação com IA" : "Interpretar a DRE com IA"}
              parametros={{
                projecao: a.projecao.id,
                ...Object.fromEntries(CHAVES_AJUSTE.filter((k) => f.digitado[k]).map((k) => [PARAMETRO_AJUSTE[k], f.digitado[k]!])),
              }}
              disponivel={ia.ativa}
              motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
            />
          </div>
        </>
      )}

      <Card className="mb-6 p-5" id="evolucao-custos">
        <CabecalhoCard
          titulo="Evolução dos custos registrados"
          descricao="Histórico de custos de aquisição e de reposição da bateria. Só registros cadastrados: nenhuma lacuna é preenchida."
        />
        <form method="get" action="/inteligencia/dre#evolucao-custos" className="mt-4 flex flex-wrap items-end gap-3">
          {a ? <input type="hidden" name="projecao" value={a.projecao.id} /> : null}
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
            <div className="overflow-x-auto">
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
    </>
  );
}
