import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import type { AnaliseProduto } from "@/modules/analise/precificacao";
import { Nota } from "./blocos";
import { ROTULO_BASE, moeda, percentual } from "./formato";

/**
 * Precificação por modalidade de recebimento. Só exibe: todos os números vêm
 * de precificarPorModalidade (motor). Mesmo custo, tributos, despesas, rateio
 * e meta em todas as linhas; só a taxa de recebimento muda.
 */
export function TabelaModalidades({ a, titulo = "Precificação por modalidade de recebimento" }: { a: AnaliseProduto; titulo?: string }) {
  const custo = a.modalidades.find((m) => m.custo !== null)?.custo ?? null;
  return (
    <Card>
      <CabecalhoCard
        titulo={titulo}
        descricao={`Qual preço praticar em cada modalidade para atingir a mesma meta. Mesma bateria, ${ROTULO_BASE[a.contexto.baseCusto].toLowerCase()} (${moeda(custo)}), tributos, despesas, rateio e meta; muda só a taxa de recebimento.`}
      />
      <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[880px] text-sm">
          <caption className="sr-only">Precificação por modalidade de recebimento</caption>
          <thead className="text-left text-xs text-suave">
            <tr>
              <th scope="col" className="py-1 pr-3 font-medium">Modalidade de recebimento</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Parcelas</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Taxa efetiva</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Preço de cobertura</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Equilíbrio operacional estimado</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Preço-alvo</th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">Diferença do preço-alvo para a referência</th>
              <th scope="col" className="py-1 text-right font-medium">Qualidade</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {a.modalidades.map((m) => (
              <tr key={m.codigo} className={cn("border-t border-borda/60", m.ehReferencia && "bg-primaria-clara/50")}>
                <th scope="row" className="py-2 pr-3 text-left font-normal">
                  {m.nome} {m.ehReferencia ? <Selo tom="azul">Referência</Selo> : null}
                </th>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{m.parcelas > 1 ? `${m.parcelas}x` : "—"}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{m.taxa === null ? <span className="text-negativo">Pendente</span> : percentual(m.taxa)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(m.limiteCoberturaVariavel)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{moeda(m.equilibrioOperacional)}</td>
                <td className="py-2 pr-3 text-right font-semibold whitespace-nowrap">{moeda(m.precoAlvo)}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap text-texto">
                  {m.ehReferencia || m.diferencaReferencia === null
                    ? "—"
                    : `${m.diferencaReferencia.startsWith("-") ? "" : "+"}${moeda(m.diferencaReferencia)} (${m.diferencaReferencia.startsWith("-") ? "" : "+"}${percentual(m.diferencaReferenciaPercentual)})`}
                </td>
                <td className="py-2 text-right"><SeloQualidade status={m.qualidade.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-1">
          <Nota>A diferença do preço-alvo não indica rentabilidade melhor ou pior: só mostra quanto o preço precisa variar para manter a mesma meta naquela modalidade.</Nota>
          <Nota>A taxa de recebimento é despesa financeira sobre a venda. Ela não altera o custo de aquisição da mercadoria, que é o mesmo em todas as linhas.</Nota>
          <Nota>Preços arredondados para cima ao centavo. O preço de cobertura só cobre custo e despesas variáveis: não é preço sustentável, porque nada sobra para as despesas fixas. O equilíbrio operacional estimado é o menor preço com resultado operacional zero na modalidade.</Nota>
          <Nota>Taxas fictícias. A taxa efetiva já inclui a antecipação, quando houver (H-01). O PIX não é presumido gratuito na operação real: o 0% é só da demonstração.</Nota>
        </div>
      </div>
    </Card>
  );
}
