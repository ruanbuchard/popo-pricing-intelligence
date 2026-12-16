import { Card } from "@/components/ui/card";
import { SeloQualidade } from "@/components/ui/selo";
import type { AnaliseProduto } from "@/modules/analise/precificacao";
import { Decimal } from "@/modules/pricing-engine";
import { moeda, percentual } from "./formato";

/** Valor intermediário com precisão total, sem arredondar (é o que o motor usou). */
function exato(v: string) {
  const d = new Decimal(v);
  return d.decimalPlaces() > 10 ? `${d.toFixed(10)}…` : d.toFixed();
}

/**
 * Memória de cálculo: gerada a partir dos parâmetros e das linhas que o motor
 * devolve (fórmula e valor efetivamente executados). Nada aqui recalcula.
 */
export function MemoriaCalculo({ a }: { a: AnaliseProduto }) {
  return (
    <Card>
      <details className="group" id="memoria">
        <summary className="cursor-pointer list-none px-5 py-4 text-base font-semibold marker:hidden focus-visible:outline-2 focus-visible:outline-primaria">
          <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>▸</span>
          Entenda o cálculo (memória de cálculo)
          <span className="ml-2 text-xs font-normal text-suave">Motor financeiro v{a.versaoMotor}</span>
        </summary>
        <div className="space-y-6 border-t border-borda px-5 py-4">
          <section aria-labelledby="mem-dados">
            <h3 id="mem-dados" className="mb-2 text-sm font-semibold">1. Dados utilizados e origem</h3>
            <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-suave">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Dado</th>
                    <th className="py-1 pr-3 font-medium">Símbolo</th>
                    <th className="py-1 pr-3 text-right font-medium">Valor</th>
                    <th className="py-1 pr-3 font-medium">Qualidade</th>
                    <th className="py-1 font-medium">Origem e vigência</th>
                  </tr>
                </thead>
                <tbody>
                  {a.parametros.map((p) => (
                    <tr key={p.chave} className="border-t border-borda/60 align-top">
                      <td className="py-1.5 pr-3">{p.nome}</td>
                      <td className="py-1.5 pr-3 font-mono text-xs">{p.simbolo}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">
                        {p.valor === null ? <span className="text-negativo">pendente</span> : p.tipo === "moeda" ? moeda(p.valor) : percentual(p.valor)}
                      </td>
                      <td className="py-1.5 pr-3"><SeloQualidade status={p.status} /></td>
                      <td className="py-1.5 text-xs text-suave">{p.origem}{p.motivo ? ` · ${p.motivo}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-suave">
              Rateio: despesas fixas operacionais de {moeda(a.rateio.despesasFixas.valor)} ÷ faturamento previsto de {moeda(a.rateio.faturamentoPrevisto.valor)}.
              Despesas financeiras ficam fora do preço (RN-D02).
            </p>
          </section>
          <section aria-labelledby="mem-formulas">
            <h3 id="mem-formulas" className="mb-2 text-sm font-semibold">2. Fórmulas executadas e resultados</h3>
            <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-suave">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Resultado</th>
                    <th className="py-1 pr-3 font-medium">Fórmula</th>
                    <th className="py-1 text-right font-medium">Valor exato</th>
                  </tr>
                </thead>
                <tbody>
                  {a.memoria.map((m) => (
                    <tr key={m.resultado} className="border-t border-borda/60">
                      <td className="py-1.5 pr-3">{m.resultado}</td>
                      <td className="py-1.5 pr-3 font-mono text-xs">{m.formula}</td>
                      <td className="py-1.5 text-right font-mono text-xs tabular-nums">{exato(m.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {a.memoria.length === 0 ? <p className="text-sm text-suave">Nenhuma fórmula pôde ser executada: faltam dados.</p> : null}
            <p className="mt-2 text-xs text-suave">
              Valores com precisão total (Decimal.js, 34 dígitos). Os cartões arredondam só na exibição; preços praticados arredondam para cima até o centavo.
            </p>
          </section>
          <section aria-labelledby="mem-hipoteses">
            <h3 id="mem-hipoteses" className="mb-2 text-sm font-semibold">3. Hipóteses e limitações</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-suave">
              {[...a.hipoteses, ...a.limitacoes].map((h) => <li key={h}>{h}</li>)}
            </ul>
          </section>
        </div>
      </details>
    </Card>
  );
}

/** Dados estruturados (JSON) que servem de base ao Analista IA. Só para o Administrador. */
export function ResultadoEstruturado({ a }: { a: AnaliseProduto }) {
  return (
    <Card>
      <details>
        <summary className="cursor-pointer px-5 py-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primaria">
          Detalhes técnicos (administrador)
        </summary>
        <div className="border-t border-borda px-5 py-4">
          <p className="mb-2 text-xs text-suave">
            Motor financeiro v{a.versaoMotor}. Dados já calculados pelo motor que servem de base ao Analista IA. A IA só interpreta estes números:
            não calcula, não acessa o banco e não altera preços, e só é chamada quando alguém pede uma análise.
          </p>
          <pre className="max-h-96 overflow-auto rounded-md bg-fundo p-3 text-xs">{JSON.stringify(a, null, 2)}</pre>
        </div>
      </details>
    </Card>
  );
}
