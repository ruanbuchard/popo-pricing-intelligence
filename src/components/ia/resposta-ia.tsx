/**
 * Fase 08: exibição da resposta estruturada do analista.
 * Os valores numéricos das evidências vêm do contexto oficial (motor), não do texto da IA.
 */
import { Bot, CircleAlert, Lightbulb, ListChecks, ShieldAlert, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import { type Evidencia, type Fundamento, type ResultadoAnalise, type SituacaoFundamento, fundamentosDoContexto } from "@/modules/ia";

type Sucesso = Extract<ResultadoAnalise, { ok: true }>;

const PRIORIDADE = { alta: { tom: "vermelho", rotulo: "Prioridade alta" }, media: { tom: "ambar", rotulo: "Prioridade média" }, baixa: { tom: "neutro", rotulo: "Prioridade baixa" } } as const;
const GRAVIDADE = { alta: { tom: "vermelho", rotulo: "Risco alto" }, media: { tom: "ambar", rotulo: "Risco médio" }, baixa: { tom: "neutro", rotulo: "Risco baixo" } } as const;
const NATUREZA = { fato_simulado: "Simulado", estimativa: "Estimativa", premissa: "Premissa" } as const;

const TIPO_FUNDAMENTO = { hipotese: "Hipótese", pendencia: "Pendência", alerta: "Alerta" } as const;

function Evidencias({ ids, mapa, fundamentos }: { ids: string[]; mapa: Map<string, Evidencia>; fundamentos?: Map<string, Fundamento> }) {
  const itens = ids.map((id) => mapa.get(id)).filter((e): e is Evidencia => Boolean(e));
  const base = ids.map((id) => fundamentos?.get(id)).filter((f): f is Fundamento => Boolean(f));
  if (!itens.length && !base.length) return null;
  return (
    <ul className="mt-2 flex flex-col gap-1 border-l-2 border-primaria/30 pl-3" aria-label="Evidências oficiais">
      {itens.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-suave">
          <span>{e.rotulo}:</span>
          <strong className="tabular-nums text-texto">{e.exibicao}</strong>
          <span className="text-[11px] uppercase tracking-wide">{NATUREZA[e.natureza]}</span>
          {e.status ? <SeloQualidade status={e.status} /> : null}
        </li>
      ))}
      {base.map((f) => (
        <li key={f.id} className="text-xs text-suave">
          <span className="text-[11px] font-semibold uppercase tracking-wide">{TIPO_FUNDAMENTO[f.tipo]}:</span> {f.texto}
        </li>
      ))}
    </ul>
  );
}

/** Situação do fundamento de riscos e recomendações (Fase 09, F08-R01). */
function SeloFundamento({ s }: { s: SituacaoFundamento | undefined }) {
  if (s === "condicional") return <Selo tom="ambar">Condicionada a hipótese ou pendência</Selo>;
  if (s === "sem_fundamento") return <Selo tom="vermelho">Sem fundamento identificado</Selo>;
  return null;
}

function Secao({ titulo, icone, children }: { titulo: string; icone: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {icone}
        {titulo}
      </h3>
      {children}
    </section>
  );
}

export function RespostaIA({ r }: { r: Sucesso }) {
  const mapa = new Map(r.contexto.evidencias.map((e) => [e.id, e]));
  const fund = new Map(fundamentosDoContexto(r.contexto).map((f) => [f.id, f]));
  const a = r.resposta;
  const ordem = { alta: 0, media: 1, baixa: 2 } as const;
  const recomendacoes = a.recomendacoes
    .map((x, i) => ({ ...x, situacao: r.verificacao.situacaoRecomendacoes[i] }))
    .sort((x, y) => ordem[x.prioridade] - ordem[y.prioridade]);
  const riscos = a.riscos.map((x, i) => ({ ...x, situacao: r.verificacao.situacaoRiscos[i] })).sort((x, y) => ordem[x.gravidade] - ordem[y.gravidade]);
  return (
    <div className="flex min-w-0 flex-col gap-6" aria-label="Análise gerada por IA">
      <div className="flex flex-wrap items-center gap-2 text-xs text-suave">
        <Selo tom="azul">
          <Bot className="size-3.5" aria-hidden />
          {r.meta.provedor === "mock" ? "Resposta simulada (mock de testes)" : "Gerado por IA"}
        </Selo>
        <span>
          Modelo {r.meta.modelo} · prompt {r.meta.promptVersao} · motor v{r.meta.versaoMotor} · {Math.round(r.meta.duracaoMs / 100) / 10} s
        </span>
      </div>

      <Card className="border-primaria/30 bg-primaria-clara/40 p-5">
        <p className="text-xs font-semibold tracking-wide text-primaria-escura uppercase">Resumo executivo</p>
        <p className="mt-2 text-base leading-relaxed">{a.resumoExecutivo}</p>
        <p className="mt-3 text-xs text-suave">
          Interpretação gerada por IA sobre simulações com dados fictícios. Não é decisão automática do sistema: a decisão é do gestor.
        </p>
      </Card>

      <Card className="p-5">
        <p className="text-xs font-semibold text-suave">Pergunta</p>
        <p className="mt-0.5 text-sm">{r.pergunta}</p>
        <p className="mt-3 text-xs font-semibold text-suave">Resposta</p>
        <p className="mt-0.5 text-sm leading-relaxed">{a.respostaPergunta}</p>
        {a.foraDoContexto ? (
          <p className="mt-2 text-xs text-atencao">A pergunta vai além dos dados financeiros disponíveis nesta análise.</p>
        ) : null}
      </Card>

      {r.avisosValidacao.length ? (
        <div role="status" className="flex gap-3 rounded-md border border-atencao/25 bg-atencao-claro px-4 py-3 text-sm text-atencao">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">Verificação automática da resposta</p>
            <ul className="mt-1 list-disc pl-4 text-texto/80">
              {r.avisosValidacao.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </div>
      ) : null}

      {riscos.length ? (
        <Secao titulo="Riscos financeiros" icone={<ShieldAlert className="size-4 text-negativo" aria-hidden />}>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {riscos.map((x, i) => (
              <Card key={i} className={cn("p-4", x.gravidade === "alta" && "border-negativo/30")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Selo tom={GRAVIDADE[x.gravidade].tom}>{GRAVIDADE[x.gravidade].rotulo}</Selo>
                  {x.produtos.map((c) => <Selo key={c}>{c}</Selo>)}
                  <SeloFundamento s={x.situacao} />
                </div>
                <p className="mt-2 text-sm font-semibold">{x.titulo}</p>
                <p className="mt-1 text-sm text-texto/85">{x.descricao}</p>
                <Evidencias ids={x.evidencias} mapa={mapa} fundamentos={fund} />
              </Card>
            ))}
          </div>
        </Secao>
      ) : null}

      {recomendacoes.length ? (
        <Secao titulo="Recomendações priorizadas" icone={<ListChecks className="size-4 text-primaria" aria-hidden />}>
          <ol className="flex flex-col gap-3">
            {recomendacoes.map((x, i) => (
              <li key={i}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums text-suave">{i + 1}.</span>
                    <Selo tom={PRIORIDADE[x.prioridade].tom}>{PRIORIDADE[x.prioridade].rotulo}</Selo>
                    <SeloFundamento s={x.situacao} />
                  </div>
                  <p className="mt-2 text-sm font-semibold">{x.acao}</p>
                  <p className="mt-1 text-sm text-texto/85">{x.justificativa}</p>
                  {x.condicoes ? <p className="mt-1 text-xs text-suave">Condições: {x.condicoes}</p> : null}
                  <Evidencias ids={x.evidencias} mapa={mapa} fundamentos={fund} />
                </Card>
              </li>
            ))}
          </ol>
        </Secao>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {a.fatos.length || a.estimativas.length ? (
          <Secao titulo="Constatações" icone={<CircleAlert className="size-4 text-primaria" aria-hidden />}>
            <Card className="divide-y divide-borda">
              {a.fatos.map((x, i) => (
                <div key={`f${i}`} className="p-4 text-sm">
                  <Selo tom="azul">Fato simulado</Selo>
                  <p className="mt-1.5">{x.texto}</p>
                  <Evidencias ids={x.evidencias} mapa={mapa} />
                </div>
              ))}
              {a.estimativas.map((x, i) => (
                <div key={`e${i}`} className="p-4 text-sm">
                  <Selo tom="ambar">Estimativa</Selo>
                  <p className="mt-1.5">{x.texto}</p>
                  <Evidencias ids={x.evidencias} mapa={mapa} />
                </div>
              ))}
            </Card>
          </Secao>
        ) : null}
        <div className="flex flex-col gap-6">
          {a.oportunidades.length ? (
            <Secao titulo="Oportunidades" icone={<Lightbulb className="size-4 text-positivo" aria-hidden />}>
              <Card className="divide-y divide-borda">
                {a.oportunidades.map((x, i) => (
                  <div key={i} className="p-4 text-sm">
                    <p className="font-semibold">{x.titulo}</p>
                    <p className="mt-1 text-texto/85">{x.descricao}</p>
                    <Evidencias ids={x.evidencias} mapa={mapa} fundamentos={fund} />
                  </div>
                ))}
              </Card>
            </Secao>
          ) : null}
          {a.dadosPendentes.length ? (
            <Secao titulo="Dados a levantar" icone={<TriangleAlert className="size-4 text-atencao" aria-hidden />}>
              <Card className="divide-y divide-borda">
                {a.dadosPendentes.map((x, i) => (
                  <div key={i} className="p-4 text-sm">
                    <p className="font-semibold">{x.item}</p>
                    <p className="mt-1 text-texto/85">{x.impacto}</p>
                  </div>
                ))}
              </Card>
            </Secao>
          ) : null}
        </div>
      </div>

      {r.verificacao.naoValidados.length ? (
        <Secao titulo="Afirmações não validadas" icone={<TriangleAlert className="size-4 text-atencao" aria-hidden />}>
          <Card className="divide-y divide-borda border-atencao/30">
            <p className="px-4 py-3 text-xs text-suave">
              A IA escreveu estas afirmações sem uma evidência oficial adequada. Elas não são constatações validadas pelo motor financeiro.
            </p>
            {r.verificacao.naoValidados.map((x, i) => (
              <div key={i} className="p-4 text-sm">
                <Selo tom="ambar">Não validada</Selo>
                <p className="mt-1.5 text-texto/85">{x.texto}</p>
                <p className="mt-1 text-xs text-suave">Motivo: {x.motivo}.</p>
              </div>
            ))}
          </Card>
        </Secao>
      ) : null}

      {a.hipoteses.length || a.limitacoes.length ? (
        <Card className="p-5 text-sm">
          {a.hipoteses.length ? (
            <>
              <p className="text-xs font-semibold text-suave">Hipóteses (não confirmadas)</p>
              <ul className="mt-1 list-disc pl-5">{a.hipoteses.map((x, i) => <li key={i}>{x.texto}</li>)}</ul>
            </>
          ) : null}
          {a.limitacoes.length ? (
            <>
              <p className="mt-3 text-xs font-semibold text-suave">Limitações</p>
              <ul className="mt-1 list-disc pl-5">{a.limitacoes.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </>
          ) : null}
        </Card>
      ) : null}

      <details className="rounded-lg border border-borda bg-white">
        <summary className="cursor-pointer px-5 py-3 text-sm font-medium">Dados utilizados nesta análise</summary>
        <div className="border-t border-borda px-5 py-4 text-sm">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
            {r.contexto.parametros.map((p) => (
              <div key={p.rotulo} className="flex gap-2">
                <dt className="text-suave">{p.rotulo}:</dt>
                <dd className="font-medium">{p.valor}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-suave">
            {r.contexto.evidencias.length} indicadores oficiais enviados ao modelo, sem custos de outros sistemas, dados pessoais ou credenciais.
            {r.meta.uso.total !== null ? ` Consumo: ${r.meta.uso.entrada ?? "?"} tokens de entrada e ${r.meta.uso.saida ?? "?"} de saída.` : ""}
            {r.meta.requestId ? ` Identificador técnico: ${r.meta.requestId}.` : ""}
          </p>
        </div>
      </details>
    </div>
  );
}
