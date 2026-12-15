"use client";

/**
 * Fase 08: tela Analista IA. O gestor escolhe o contexto financeiro, faz uma
 * pergunta (rápida ou própria) e recebe uma análise pontual. Sem histórico.
 */
import { Bot, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Botao } from "@/components/ui/botao";
import { AreaTexto, Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { Card } from "@/components/ui/card";
import { PERGUNTAS_RAPIDAS, PERGUNTAS_RAPIDAS_DRE, PERGUNTAS_RAPIDAS_INVESTIMENTOS, PERGUNTAS_RAPIDAS_RENTABILIDADE, TAMANHO_MAXIMO_PERGUNTA, type TipoContexto } from "@/modules/ia";
import { EstadoAnalise, useAnaliseIA } from "./analise-ia";

interface Props {
  produtos: Array<{ id: string; rotulo: string }>;
  condicoes: Array<{ codigo: string; nome: string }>;
  projecoes: Array<{ id: string; rotulo: string }>;
  investimentos: Array<{ id: string; rotulo: string }>;
  data: string;
  disponivel: boolean;
  motivoIndisponivel?: string;
}

const CONTEXTOS: Array<{ tipo: TipoContexto; rotulo: string; ajuda: string }> = [
  { tipo: "catalogo", rotulo: "Catálogo completo", ajuda: "Indicadores do dashboard: todas as baterias ativas." },
  { tipo: "produto", rotulo: "Um produto", ajuda: "Precificação de uma bateria: custos, preço-alvo, markup e modalidades." },
  { tipo: "simulacao", rotulo: "Simulação de desconto", ajuda: "Efeito de um desconto em uma bateria, por modalidade de recebimento." },
  { tipo: "dre", rotulo: "DRE gerencial", ajuda: "Projeção mensal: margem global, resultado operacional, equilíbrio e sensibilidade." },
  { tipo: "rentabilidade", rotulo: "Rentabilidade", ajuda: "Retorno operacional sobre o capital informado, margem e giro do capital." },
  { tipo: "investimentos", rotulo: "ROI e investimentos", ajuda: "ROI, Payback, VPL e TIR de um projeto, com comparação entre todos os projetos ativos." },
];

const PERGUNTAS: Partial<Record<TipoContexto, readonly string[]>> = {
  dre: PERGUNTAS_RAPIDAS_DRE,
  rentabilidade: PERGUNTAS_RAPIDAS_RENTABILIDADE,
  investimentos: PERGUNTAS_RAPIDAS_INVESTIMENTOS,
};

export function PainelAnalista({ produtos, condicoes, projecoes, investimentos, data, disponivel, motivoIndisponivel }: Props) {
  const [tipo, setTipo] = useState<TipoContexto>("catalogo");
  const [produto, setProduto] = useState(produtos[0]?.id ?? "");
  const [projecao, setProjecao] = useState(projecoes[0]?.id ?? "");
  const [investimento, setInvestimento] = useState(investimentos[0]?.id ?? "");
  const [base, setBase] = useState("");
  const [condicao, setCondicao] = useState("");
  const [desconto, setDesconto] = useState("10");
  const [pergunta, setPergunta] = useState("");
  const { resultado, pendente, analisar, limpar } = useAnaliseIA();

  const parametros = (): Record<string, string> => {
    if (tipo === "dre" || tipo === "rentabilidade") return projecao ? { projecao } : {};
    if (tipo === "investimentos") {
      // Compara o projeto escolhido com os demais projetos ativos (até 4).
      const outros = investimentos.filter((i) => i.id !== investimento).slice(0, 3);
      return investimento ? { projeto: investimento, ...Object.fromEntries([investimento, ...outros.map((o) => o.id)].map((id, i) => [`c${i + 1}`, id])) } : {};
    }
    const p: Record<string, string> = { data };
    if (base) p.base = base;
    if (condicao) p.condicao = condicao;
    if (tipo !== "catalogo") p.produto = produto;
    if (tipo === "simulacao" && desconto.trim()) p.desconto = desconto.trim();
    return p;
  };
  const enviar = (texto: string) => {
    if (!disponivel || pendente) return;
    analisar(tipo, parametros(), texto.trim() || undefined);
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {!disponivel ? (
        <div role="status" className="rounded-md border border-borda bg-fundo px-4 py-3 text-sm text-suave">
          {motivoIndisponivel ?? "O analista de IA está desativado neste ambiente."} Os indicadores, a precificação e o simulador continuam funcionando.
        </div>
      ) : null}

      <Card className="p-5">
        <form
          aria-label="Pedido ao analista"
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(pergunta);
          }}
        >
          <fieldset>
            <legend className="text-sm font-semibold">1. Contexto financeiro</legend>
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
              {CONTEXTOS.map((c) => (
                <label key={c.tipo} className={`flex cursor-pointer gap-2 rounded-md border p-3 text-sm ${tipo === c.tipo ? "border-primaria bg-primaria-clara/40" : "border-borda"}`}>
                  <input type="radio" name="contexto" value={c.tipo} checked={tipo === c.tipo} onChange={() => setTipo(c.tipo)} className="mt-0.5" />
                  <span>
                    <span className="font-medium">{c.rotulo}</span>
                    <span className="block text-xs text-suave">{c.ajuda}</span>
                  </span>
                </label>
              ))}
            </div>
            {tipo === "investimentos" ? (
              <div className="mt-3 max-w-md">
                <Rotulo htmlFor="ia-investimento">Investimento</Rotulo>
                <Selecao id="ia-investimento" value={investimento} onChange={(e) => setInvestimento(e.target.value)}>
                  {investimentos.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
                </Selecao>
              </div>
            ) : tipo === "dre" || tipo === "rentabilidade" ? (
              <div className="mt-3 max-w-md">
                <Rotulo htmlFor="ia-projecao">Projeção</Rotulo>
                <Selecao id="ia-projecao" value={projecao} onChange={(e) => setProjecao(e.target.value)}>
                  {projecoes.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
                </Selecao>
              </div>
            ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {tipo !== "catalogo" ? (
                <div>
                  <Rotulo htmlFor="ia-produto">Bateria</Rotulo>
                  <Selecao id="ia-produto" value={produto} onChange={(e) => setProduto(e.target.value)}>
                    {produtos.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
                  </Selecao>
                </div>
              ) : null}
              <div>
                <Rotulo htmlFor="ia-base">Base de custo</Rotulo>
                <Selecao id="ia-base" value={base} onChange={(e) => setBase(e.target.value)}>
                  <option value="">Da meta vigente</option>
                  <option value="aquisicao">Custo de aquisição</option>
                  <option value="reposicao">Custo de reposição</option>
                </Selecao>
              </div>
              <div>
                <Rotulo htmlFor="ia-condicao">Modalidade de recebimento</Rotulo>
                <Selecao id="ia-condicao" value={condicao} onChange={(e) => setCondicao(e.target.value)}>
                  <option value="">Referência das metas</option>
                  {condicoes.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}
                </Selecao>
              </div>
              {tipo === "simulacao" ? (
                <div>
                  <Rotulo htmlFor="ia-desconto">Desconto (%)</Rotulo>
                  <Entrada id="ia-desconto" inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="10" />
                </div>
              ) : null}
            </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">2. Pergunta rápida</legend>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Perguntas rápidas">
              {(PERGUNTAS[tipo] ?? PERGUNTAS_RAPIDAS).map((q) => (
                <Botao
                  key={q}
                  type="button"
                  variante="secundario"
                  tamanho="sm"
                  disabled={!disponivel || pendente}
                  onClick={() => {
                    setPergunta(q);
                    enviar(q);
                  }}
                >
                  {q}
                </Botao>
              ))}
            </div>
          </fieldset>

          <div>
            <Rotulo htmlFor="ia-pergunta">3. Ou escreva sua pergunta</Rotulo>
            <AreaTexto
              id="ia-pergunta"
              rows={3}
              maxLength={TAMANHO_MAXIMO_PERGUNTA}
              value={pergunta}
              onChange={(e) => setPergunta(e.target.value)}
              placeholder="Ex.: Qual bateria tem a maior distância até o preço-alvo e o que devo verificar antes de reajustar?"
            />
            <p className="mt-1 text-xs text-suave">
              {pergunta.length}/{TAMANHO_MAXIMO_PERGUNTA} caracteres. O analista responde só com base nos dados financeiros do sistema.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Botao type="submit" disabled={!disponivel || pendente} aria-busy={pendente}>
              {pendente ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Bot className="size-4" aria-hidden />}
              {pendente ? "Analisando…" : "Analisar"}
            </Botao>
            {resultado && !pendente ? (
              <Botao type="button" variante="fantasma" onClick={() => { limpar(); setPergunta(""); }}>
                Nova análise
              </Botao>
            ) : null}
          </div>
        </form>
      </Card>

      <EstadoAnalise resultado={resultado} pendente={pendente} />
    </div>
  );
}
