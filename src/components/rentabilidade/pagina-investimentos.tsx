import { AcaoConfirmada } from "@/components/ui/acao-confirmada";
import Link from "next/link";
import { Archive, ArchiveRestore, CircleAlert, CircleCheck } from "lucide-react";
import { CabecalhoPagina, AcessoRestrito } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Aviso, CartaoIndicador, Nota } from "@/components/analise/blocos";
import { dataBR, moeda, percentual, AUSENTE } from "@/components/analise/formato";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { SeloQualidade } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { type Busca } from "@/modules/analise/parametros-url";
import { type IndicadoresInvestimentoTexto, type ProjetoTexto, analisarInvestimentos, lerFiltrosInvestimento } from "@/modules/analise/rentabilidade";
import { listarInvestimentos } from "@/modules/dados/capital-investimentos";
import { estadoIA } from "@/modules/ia/config";
import { Decimal } from "@/modules/pricing-engine";
import { arquivar } from "@/modules/rentabilidade/acoes";
import { FormularioInvestimento } from "./formularios";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const um = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);
const paraCampo = (v: string | null | undefined, vezes100 = false) => (v === null || v === undefined ? "" : (vezes100 ? new Decimal(v).times(100) : new Decimal(v)).toFixed().replace(".", ","));
const unidade = (p: "mensal" | "anual", n: number | string) => `${String(n).replace(".", ",")} ${p === "mensal" ? (n === 1 ? "mês" : "meses") : n === 1 ? "ano" : "anos"}`;
const casas = (v: string | null, n = 2) => (v === null ? AUSENTE : new Decimal(v).toFixed(n, Decimal.ROUND_HALF_UP).replace(".", ","));

function textoPayback(i: IndicadoresInvestimentoTexto, p: "mensal" | "anual") {
  return i.paybackPeriodo !== null ? unidade(p, i.paybackPeriodo) : (i.paybackMensagem ?? AUSENTE);
}
function textoTIR(i: IndicadoresInvestimentoTexto, p: "mensal" | "anual") {
  if (i.tir !== null) return `${percentual(i.tir)} ${p === "mensal" ? "a.m." : "a.a."}`;
  return i.tirSituacao === "multiplas_possiveis" ? "Não única" : i.tirSituacao === "sem_mudanca_de_sinal" ? "Não existe" : "Indisponível";
}

function Indicadores({ p, i }: { p: ProjetoTexto; i: IndicadoresInvestimentoTexto }) {
  return (
    <section aria-label="Indicadores do investimento" className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CartaoIndicador titulo={`ROI acumulado (${unidade(p.periodicidade, p.horizonte)})`} valor={percentual(i.roi)} ajuda={`Ganho líquido ${moeda(i.ganhoLiquido)} ÷ investimento ${moeda(i.investimentoTotal)}.`} />
      <CartaoIndicador
        titulo="Payback simples"
        valor={textoPayback(i, p.periodicidade)}
        ajuda={i.paybackInterpolado !== null ? `≈ ${casas(i.paybackInterpolado)} ${p.periodicidade === "mensal" ? "meses" : "anos"} se a geração fosse uniforme dentro do período (hipótese).` : "Fluxos considerados no fim de cada período."}
      />
      <CartaoIndicador
        titulo="VPL"
        valor={moeda(i.vpl)}
        ajuda={i.vpl === null ? "Informe a taxa mínima de atratividade: ela nunca é presumida." : `À TMA de ${percentual(i.taxaPeriodo)} ${p.periodicidade === "mensal" ? "ao mês" : "ao ano"}.`}
      />
      <CartaoIndicador
        titulo={`TIR ${p.periodicidade}`}
        valor={textoTIR(i, p.periodicidade)}
        ajuda={i.tirAnualEquivalente !== null ? `${i.tirMensagem} Complementar: equivale a ${percentual(i.tirAnualEquivalente)} ao ano (composta), equivalência matemática e não previsão de retorno anual.` : i.tirMensagem}
      />
    </section>
  );
}

function TabelaFluxos({ p, i }: { p: ProjetoTexto; i: IndicadoresInvestimentoTexto }) {
  if (!i.fluxos.length || i.erros.length) return null;
  return (
    <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <caption className="sr-only">Fluxo de caixa incremental por período</caption>
        <thead>
          <tr className="border-b border-borda text-left text-xs text-suave">
            <th scope="col" className="py-2 pr-3 font-medium">Período</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Fluxo incremental</th>
            <th scope="col" className="py-2 text-right font-medium">Acumulado</th>
          </tr>
        </thead>
        <tbody>
          {i.fluxos.map((f, n) => (
            <tr key={n} className={cn("border-b border-borda/60 last:border-0", n === i.paybackPeriodo && "bg-fundo font-medium")}>
              <th scope="row" className="py-1.5 pr-3 text-left font-normal">{n === 0 ? "0 (investimento)" : `${n}${n === i.paybackPeriodo ? " (recuperação)" : ""}`}</th>
              <td className={cn("py-1.5 pr-3 text-right tabular-nums whitespace-nowrap", f.startsWith("-") && "text-negativo")}>{moeda(f)}</td>
              <td className={cn("py-1.5 text-right tabular-nums whitespace-nowrap", i.acumulado[n]?.startsWith("-") && "text-negativo")}>{moeda(i.acumulado[n])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-xs text-suave">Periodicidade: {p.periodicidade}. Período 0 = desembolso inicial.</p>
    </div>
  );
}

export async function PaginaInvestimentos({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const busca = await searchParams;
  const f = lerFiltrosInvestimento(busca);
  const client = await createSupabaseServerClient();
  const [a, registros] = await Promise.all([analisarInvestimentos(client, f), listarInvestimentos(client)]);
  const ia = estadoIA();
  const s = a.selecionado;
  const novo = um(busca.novo);
  const editar = um(busca.editar);
  const periodosPedido = Number.parseInt(um(busca.periodos) ?? "", 10);
  const ok = um(busca.ok);
  const erro = um(busca.erro);

  let formulario: React.ReactNode = null;
  if (novo === "constante" || novo === "variavel") {
    const n = periodosPedido >= 1 && periodosPedido <= 120 ? periodosPedido : 12;
    formulario = (
      <FormularioInvestimento key={`novo-${novo}-${n}`} modoFluxo={novo} periodos={n} iniciais={{ status_dado: "ficticia", periodicidade: "mensal", tma_periodicidade: "mensal", horizonte: String(n), categoria: "marketing" }} cancelar="/inteligencia/investimentos#projetos" />
    );
  } else if (editar && UUID.test(editar)) {
    const r = registros.find((x) => x.id === editar);
    if (r) {
      const ini: Record<string, string> = {
        codigo: r.codigo, nome: r.nome, categoria: r.categoria, descricao: r.descricao ?? "", data_inicio: r.dataInicio, horizonte: String(r.horizonte),
        periodicidade: r.periodicidade, tma_periodicidade: r.tmaPeriodicidade, premissas: r.premissas ?? "", status_dado: r.status, origem: r.origem,
        data_referencia: r.dataReferencia, responsavel: r.responsavel,
      };
      for (const k of ["investimento_inicial", "capital_giro_adicional", "beneficio_constante", "custo_constante", "valor_residual"]) ini[k] = paraCampo(r.valores[k]);
      ini.tma = paraCampo(r.valores.tma, true);
      for (const fl of r.fluxos) {
        ini[`b_${fl.periodo}`] = paraCampo(fl.beneficio);
        ini[`c_${fl.periodo}`] = paraCampo(fl.custo);
      }
      const n = periodosPedido >= 1 && periodosPedido <= 120 ? periodosPedido : r.horizonte;
      formulario = <FormularioInvestimento key={`ed-${editar}-${n}`} modoFluxo={r.modoFluxo} id={r.id} periodos={n} iniciais={ini} cancelar="/inteligencia/investimentos#projetos" />;
    }
  }

  const ativos = a.projetos.filter((p) => p.ativo);
  return (
    <>
      <CabecalhoPagina
        grupo="Inteligência financeira"
        titulo="ROI e investimentos"
        descricao="ROI, Payback, VPL e TIR de investimentos específicos a partir de fluxos de caixa incrementais projetados. O sistema calcula; a decisão é do gestor."
        acoes={<AvisoFicticio />}
      />
      {ok ? <p role="status" className="mb-4 flex items-center gap-2 rounded-md border border-positivo/20 bg-positivo-claro px-3 py-2 text-sm text-positivo"><CircleCheck className="size-4" aria-hidden />{ok.slice(0, 200)}</p> : null}
      {erro ? <p role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo"><CircleAlert className="size-4" aria-hidden />{erro.slice(0, 200)}</p> : null}

      {!s ? (
        <Aviso tom="neutro" titulo="Nenhum investimento cadastrado">Cadastre um projeto abaixo para ver ROI, Payback, VPL e TIR.</Aviso>
      ) : (
        <>
          <form method="get" action="/inteligencia/investimentos" className="mb-4 flex flex-wrap items-end gap-3">
            <div>
              <Rotulo htmlFor="projeto">Investimento</Rotulo>
              <Selecao id="projeto" name="projeto" defaultValue={s.id}>
                {ativos.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.nome}</option>)}
              </Selecao>
            </div>
            <button type="submit" className={classesBotao("secundario")}>Ver investimento</button>
          </form>

          <Card className="mb-6 p-5" id="indicadores">
            <CabecalhoCard
              titulo={`${s.codigo} · ${s.nome}`}
              descricao={`${s.categoriaRotulo}. Horizonte de ${unidade(s.periodicidade, s.horizonte)}, fluxo ${s.modoFluxo === "constante" ? "constante" : "variável por período"}. ${s.descricao ?? ""}`}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-suave">
              <SeloQualidade status={s.status} /> Origem: {s.origem}. Responsável: {s.responsavel}. Referência: {dataBR(s.dataReferencia)}.
            </div>
            <div className="mt-4 flex flex-col gap-2">
              {s.indicadores.erros.length ? <Aviso tom="negativo" titulo="Indicadores indisponíveis">{s.indicadores.erros.join(" ")}</Aviso> : null}
              {s.indicadores.paybackPeriodo === null && !s.indicadores.erros.length ? <Aviso tom="atencao" titulo={s.indicadores.paybackMensagem ?? "Investimento não recuperado."} /> : null}
              {s.indicadores.vpl?.startsWith("-") ? (
                <Aviso tom="atencao" titulo="VPL negativo">À taxa mínima de atratividade informada, os fluxos projetados não remuneram o investimento: o projeto destrói valor nessa taxa, mesmo que recupere o capital.</Aviso>
              ) : null}
              {s.indicadores.avisos.map((t) => <Aviso key={t} tom="neutro" titulo={t} papel="note" />)}
            </div>
            <div className="mt-4"><Indicadores p={s} i={s.indicadores} /></div>
            <div className="grid gap-6 xl:grid-cols-2">
              <TabelaFluxos p={s} i={s.indicadores} />
              <div className="flex flex-col gap-1">
                {s.indicadores.paybackDescontadoPeriodo !== null || s.indicadores.paybackDescontadoMensagem ? (
                  <p className="text-sm">Payback descontado pela TMA: <strong>{s.indicadores.paybackDescontadoPeriodo !== null ? unidade(s.periodicidade, s.indicadores.paybackDescontadoPeriodo) : s.indicadores.paybackDescontadoMensagem}</strong></p>
                ) : null}
                {s.indicadores.tirCandidatas.length > 1 ? <p className="text-sm text-suave">Taxas que zeram o VPL: {s.indicadores.tirCandidatas.map((c) => percentual(c)).join("; ")}. Nenhuma é apresentada como TIR única.</p> : null}
                {s.premissasProjeto ? <Nota>Premissas do projeto: {s.premissasProjeto}</Nota> : null}
                {s.indicadores.premissas.map((p) => <Nota key={p}>{p}</Nota>)}
                <Nota>ROI = ganho líquido acumulado ÷ investimento. VPL = −investimento + fluxos descontados pela TMA. TIR = taxa que zera o VPL, na periodicidade dos fluxos.</Nota>
              </div>
            </div>
          </Card>

          <Card className="mb-6 p-5" id="sensibilidade">
            <CabecalhoCard titulo="Análise de sensibilidade" descricao="Simule mudanças nas premissas. Nada é gravado: o projeto cadastrado não muda." />
            <form method="get" action="/inteligencia/investimentos#sensibilidade" className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <input type="hidden" name="projeto" value={s.id} />
              {[
                ["s_inv", "Investimento inicial (%)", "+10"],
                ["s_ben", "Benefícios (%)", "-20"],
                ["s_cus", "Custos incrementais (%)", "+15"],
                ["s_atr", "Atraso (períodos)", "1"],
                ["s_tma", "Nova TMA (%)", "12"],
              ].map(([k, r, ph]) => (
                <div key={k}>
                  <Rotulo htmlFor={k!}>{r}</Rotulo>
                  <Entrada id={k} name={k} defaultValue={f.digitado[k as keyof typeof f.digitado] ?? ""} placeholder={ph} inputMode="decimal" autoComplete="off" />
                </div>
              ))}
              <div className="flex items-end"><button type="submit" className={classesBotao("primario")}>Simular</button></div>
            </form>
            {a.simulacao ? (
              <div className="mt-4">
                {a.simulacao.erros.length ? <Aviso tom="negativo" titulo="Simulação com dados inválidos">{a.simulacao.erros.join(" ")}</Aviso> : null}
                <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-3 relative overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <caption className="sr-only">Cenário inicial e cenário simulado do investimento</caption>
                    <thead>
                      <tr className="border-b border-borda text-left text-xs text-suave">
                        <th scope="col" className="py-2 pr-3 font-medium">Indicador</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">Inicial</th>
                        <th scope="col" className="py-2 text-right font-medium">Simulado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Investimento total", moeda(s.indicadores.investimentoTotal), moeda(a.simulacao.indicadores.investimentoTotal)],
                        ["ROI acumulado", percentual(s.indicadores.roi), percentual(a.simulacao.indicadores.roi)],
                        ["Payback simples", textoPayback(s.indicadores, s.periodicidade), textoPayback(a.simulacao.indicadores, s.periodicidade)],
                        ["VPL", moeda(s.indicadores.vpl), moeda(a.simulacao.indicadores.vpl)],
                        ["TIR", textoTIR(s.indicadores, s.periodicidade), textoTIR(a.simulacao.indicadores, s.periodicidade)],
                      ].map(([r, i, x]) => (
                        <tr key={r} className="border-b border-borda/60 last:border-0">
                          <th scope="row" className="py-2 pr-3 text-left font-normal">{r}</th>
                          <td className="py-2 pr-3 text-right tabular-nums">{i}</td>
                          <td className={cn("py-2 text-right tabular-nums font-medium", x?.includes("-") && "text-negativo")}>{x}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 flex flex-col gap-1" aria-label="Premissas da simulação">
                  {a.simulacao.premissas.map((p) => <Nota key={p}>{p}</Nota>)}
                </div>
              </div>
            ) : null}
          </Card>

          <div className="mb-6">
            <AnaliseIA
              tipo="investimentos"
              rotulo="Interpretar o investimento com IA"
              parametros={{
                projeto: s.id,
                ...(a.comparacao ? Object.fromEntries(a.comparacao.projetos.map((p, i) => [`c${i + 1}`, p.id])) : {}),
                ...Object.fromEntries(Object.entries(f.digitado).filter(([, v]) => v)),
              }}
              disponivel={ia.ativa}
              motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
            />
          </div>

          <Card className="mb-6 p-5" id="comparacao">
            <CabecalhoCard titulo="Comparação de investimentos" descricao="Escolha dois ou mais projetos. O sistema aponta diferenças de horizonte, capital e taxa; não elege um vencedor." />
            <form method="get" action="/inteligencia/investimentos#comparacao" className="mt-4 flex flex-wrap items-end gap-4">
              <input type="hidden" name="projeto" value={s.id} />
              <fieldset className="flex flex-wrap gap-4">
                <legend className="sr-only">Projetos a comparar</legend>
                {ativos.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="comparar" value={p.id} defaultChecked={f.comparar.includes(p.id)} />
                    {p.codigo}
                  </label>
                ))}
              </fieldset>
              <button type="submit" className={classesBotao("secundario")}>Comparar</button>
            </form>
            {a.comparacao ? (
              <>
                <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <caption className="sr-only">Comparação dos projetos selecionados</caption>
                    <thead>
                      <tr className="border-b border-borda text-left text-xs text-suave">
                        <th scope="col" className="py-2 pr-3 font-medium">Projeto</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">Investimento</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">Horizonte</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">TMA</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">ROI</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">Payback</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">VPL</th>
                        <th scope="col" className="py-2 pr-3 text-right font-medium">TIR</th>
                        <th scope="col" className="py-2 font-medium">Qualidade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.comparacao.projetos.map((p) => (
                        <tr key={p.id} className="border-b border-borda/60 last:border-0">
                          <th scope="row" className="py-2 pr-3 text-left font-medium">{p.codigo}<span className="block text-xs font-normal text-suave">{p.categoriaRotulo}</span></th>
                          <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{moeda(p.indicadores.investimentoTotal)}</td>
                          <td className="py-2 pr-3 text-right">{unidade(p.periodicidade, p.horizonte)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{p.tmaInformada === null ? "não informada" : `${percentual(p.tmaInformada)} ${p.tmaPeriodicidade === "mensal" ? "a.m." : "a.a."}`}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{percentual(p.indicadores.roi)}</td>
                          <td className="py-2 pr-3 text-right">{p.indicadores.paybackPeriodo !== null ? unidade(p.periodicidade, p.indicadores.paybackPeriodo) : "não recuperado"}</td>
                          <td className={cn("py-2 pr-3 text-right tabular-nums whitespace-nowrap", p.indicadores.vpl?.startsWith("-") && "text-negativo")}>{moeda(p.indicadores.vpl)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{textoTIR(p.indicadores, p.periodicidade)}</td>
                          <td className="py-2"><SeloQualidade status={p.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {a.comparacao.avisos.map((t) => <Aviso key={t} tom={/não é automaticamente/.test(t) ? "neutro" : "atencao"} titulo={t} papel="note" />)}
                </div>
              </>
            ) : f.comparar.length ? <p className="mt-3 text-sm text-suave">Escolha pelo menos dois projetos ativos.</p> : null}
          </Card>
        </>
      )}

      <Card className="mb-6 p-5" id="projetos">
        <CabecalhoCard titulo="Projetos de investimento" descricao="Cadastro de projetos fictícios. Não inclui investimentos financeiros nem compra de ativos." />
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Link href="/inteligencia/investimentos?novo=constante#projetos" className={classesBotao("secundario")}>Novo investimento com fluxo constante</Link>
          <form method="get" action="/inteligencia/investimentos#projetos" className="flex items-end gap-2">
            <input type="hidden" name="novo" value="variavel" />
            <div>
              <Rotulo htmlFor="periodos">Períodos</Rotulo>
              <Entrada id="periodos" name="periodos" defaultValue="12" inputMode="numeric" className="w-20" />
            </div>
            <button type="submit" className={classesBotao("secundario")}>Novo investimento com fluxo variável</button>
          </form>
        </div>
        {formulario}
        <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Investimentos cadastrados</caption>
            <thead>
              <tr className="border-b border-borda text-left text-xs text-suave">
                <th scope="col" className="py-2 pr-3 font-medium">Código</th>
                <th scope="col" className="py-2 pr-3 font-medium">Nome</th>
                <th scope="col" className="py-2 pr-3 font-medium">Categoria</th>
                <th scope="col" className="py-2 pr-3 font-medium">Qualidade</th>
                <th scope="col" className="py-2 pr-3 font-medium">Situação</th>
                <th scope="col" className="py-2 font-medium"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {a.projetos.map((p) => (
                <tr key={p.id} className={cn("border-b border-borda/60 last:border-0", !p.ativo && "text-suave")}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium">{p.codigo}</th>
                  <td className="py-2 pr-3">{p.nome}</td>
                  <td className="py-2 pr-3">{p.categoriaRotulo}</td>
                  <td className="py-2 pr-3"><SeloQualidade status={p.status} /></td>
                  <td className="py-2 pr-3">{p.ativo ? "Ativo" : "Arquivado"}</td>
                  <td className="py-2">
                    <div className="flex justify-end gap-1">
                      {p.ativo ? (
                        <>
                          <Link href={`/inteligencia/investimentos?projeto=${p.id}#indicadores`} className={classesBotao("fantasma")} aria-label={`Ver ${p.codigo}`}>Ver</Link>
                          <Link href={`/inteligencia/investimentos?editar=${p.id}#projetos`} className={classesBotao("fantasma")} aria-label={`Editar ${p.codigo}`}>Editar</Link>
                        </>
                      ) : null}
                      <AcaoConfirmada
                        acao={arquivar.bind(null, "investimento", p.id, !p.ativo)}
                        rotulo={p.ativo ? "Arquivar" : "Reativar"}
                        rotuloAcessivel={`${p.ativo ? "Arquivar" : "Reativar"} ${p.codigo}`}
                        icone={p.ativo ? <Archive className="size-4" aria-hidden /> : <ArchiveRestore className="size-4" aria-hidden />}
                        pergunta={`Arquivar ${p.codigo}?`}
                        rotuloConfirmar="Confirmar arquivamento"
                        perigosa={p.ativo}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
