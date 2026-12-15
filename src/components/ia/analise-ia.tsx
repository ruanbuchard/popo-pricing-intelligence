"use client";

/**
 * Fase 08: botão e área de resposta do analista. A IA só é chamada por clique
 * explícito; o botão fica bloqueado enquanto a análise roda.
 */
import { Bot, LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Botao } from "@/components/ui/botao";
import { Card } from "@/components/ui/card";
import type { ResultadoAnalise, TipoContexto } from "@/modules/ia";
import { analisarComIA } from "@/modules/ia/acoes";
import { RespostaIA } from "./resposta-ia";

export interface PropsAnaliseIA {
  tipo: TipoContexto;
  parametros: Record<string, string>;
  rotulo: string;
  disponivel: boolean;
  motivoIndisponivel?: string;
  pergunta?: string;
  /** Mostrar o resultado logo abaixo do botão (padrão) ou deixar o pai controlar. */
  compacto?: boolean;
}

export function useAnaliseIA() {
  const [resultado, setResultado] = useState<ResultadoAnalise | null>(null);
  const [pendente, iniciar] = useTransition();
  const emCurso = useRef(false);
  const analisar = (tipo: TipoContexto, parametros: Record<string, string>, pergunta?: string) => {
    if (emCurso.current) return;
    emCurso.current = true;
    setResultado(null);
    iniciar(async () => {
      try {
        setResultado(await analisarComIA({ tipo, parametros, pergunta }));
      } catch {
        setResultado({ ok: false, codigo: "indisponivel", mensagem: "Não foi possível falar com o servidor. Tente de novo." });
      } finally {
        emCurso.current = false;
      }
    });
  };
  return { resultado, pendente, analisar, limpar: () => setResultado(null) };
}

/** Fase 09 (F08-R04): mostra o tempo decorrido e a etapa, porque uma análise real leva de 20 a 40 segundos. */
function Processando() {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const inicio = Date.now();
    const id = setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const etapa =
    segundos < 3
      ? "Reunindo os indicadores oficiais calculados pelo motor…"
      : segundos < 45
        ? "A IA está interpretando os indicadores. Análises reais costumam levar de 20 a 40 segundos."
        : "Ainda processando. Se passar de um minuto, a análise é encerrada e você pode tentar de novo.";
  return (
    <Card className="flex items-center gap-3 p-5 text-sm" role="status" aria-live="polite" aria-busy="true">
      <LoaderCircle className="size-5 animate-spin text-primaria" aria-hidden />
      <div>
        <p className="font-semibold">
          Analisando os indicadores… <span className="tabular-nums font-normal text-suave" aria-hidden>{segundos} s</span>
        </p>
        <p className="text-xs text-suave">{etapa}</p>
        <p className="mt-1 text-xs text-suave">Os números já foram calculados pelo sistema. Você pode continuar consultando a tela enquanto isso.</p>
      </div>
    </Card>
  );
}

export function EstadoAnalise({ resultado, pendente, onNova }: { resultado: ResultadoAnalise | null; pendente: boolean; onNova?: () => void }) {
  if (pendente) return <Processando />;
  if (!resultado) return null;
  if (!resultado.ok) {
    return (
      <div role="alert" className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-negativo/25 bg-negativo-claro px-4 py-3 text-sm">
        <div>
          <p className="font-semibold text-negativo">Analista de IA indisponível</p>
          <p className="mt-0.5 text-texto/80">{resultado.mensagem}</p>
        </div>
        {onNova ? (
          <Botao variante="secundario" tamanho="sm" onClick={onNova}>
            <RotateCcw className="size-3.5" aria-hidden /> Tentar de novo
          </Botao>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <RespostaIA r={resultado} />
      {onNova ? (
        <div>
          <Botao variante="secundario" tamanho="sm" onClick={onNova}>
            <RotateCcw className="size-3.5" aria-hidden /> Nova análise
          </Botao>
        </div>
      ) : null}
    </div>
  );
}

/** Botão "Analisar com IA" para dashboard, precificação e simulador. */
export function AnaliseIA({ tipo, parametros, rotulo, disponivel, motivoIndisponivel, pergunta }: PropsAnaliseIA) {
  const { resultado, pendente, analisar } = useAnaliseIA();
  const executar = () => analisar(tipo, parametros, pergunta);
  return (
    <section aria-label="Analista de IA" className="flex min-w-0 flex-col gap-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <Bot className="mt-0.5 size-5 shrink-0 text-primaria" aria-hidden />
          <div>
            <p className="text-sm font-semibold">Analista financeiro com IA</p>
            <p className="text-xs text-suave">
              {disponivel
                ? "Interpreta os resultados já calculados, com os filtros atuais. Só roda quando você pede."
                : (motivoIndisponivel ?? "O analista de IA está desativado neste ambiente.")}
            </p>
          </div>
        </div>
        <Botao onClick={executar} disabled={!disponivel || pendente} aria-busy={pendente}>
          {pendente ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Bot className="size-4" aria-hidden />}
          {pendente ? "Analisando…" : rotulo}
        </Botao>
      </Card>
      <EstadoAnalise resultado={resultado} pendente={pendente} onNova={resultado ? executar : undefined} />
    </section>
  );
}
