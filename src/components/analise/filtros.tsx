import { SlidersHorizontal } from "lucide-react";
import { Botao } from "@/components/ui/botao";
import { Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { Card } from "@/components/ui/card";
import type { CondicaoResumo, ProdutoResumo } from "@/modules/analise/precificacao";
import type { FiltrosAnalise } from "@/modules/analise/parametros-url";
import type { BaseCusto } from "@/modules/pricing-engine";

/**
 * Formulário GET: os filtros vão na URL, então a tela é calculada no servidor
 * e o endereço pode ser compartilhado. Nada é gravado.
 */
export function FormularioFiltros({
  acao, produtos, condicoes, filtros, produtoId, base, condicao, simulador,
}: {
  acao: string;
  produtos: ProdutoResumo[];
  condicoes: CondicaoResumo[];
  filtros: FiltrosAnalise;
  produtoId: string;
  base: BaseCusto;
  condicao: string;
  simulador?: boolean;
}) {
  return (
    <Card className="mb-6 p-4">
      <form method="get" action={acao} aria-label="Parâmetros da análise" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Rotulo htmlFor="filtro-produto">Bateria</Rotulo>
          <Selecao id="filtro-produto" name="produto" defaultValue={produtoId}>
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo} · {p.marca} {p.modelo}
                {p.ativo ? "" : " (inativa)"}
              </option>
            ))}
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="filtro-base">Base de custo</Rotulo>
          <Selecao id="filtro-base" name="base" defaultValue={base}>
            <option value="aquisicao">Custo de aquisição</option>
            <option value="reposicao">Custo de reposição</option>
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="filtro-condicao">Condição de pagamento</Rotulo>
          <Selecao id="filtro-condicao" name="condicao" defaultValue={condicao}>
            {condicoes.map((c) => (
              <option key={c.codigo} value={c.codigo}>
                {c.nome}
              </option>
            ))}
          </Selecao>
        </div>
        <div>
          <Rotulo htmlFor="filtro-data">Data de referência</Rotulo>
          <Entrada id="filtro-data" name="data" type="date" defaultValue={filtros.data} />
        </div>
        {simulador ? (
          <>
            <div>
              <Rotulo htmlFor="filtro-desconto">Desconto (%)</Rotulo>
              <Entrada id="filtro-desconto" name="desconto" inputMode="decimal" placeholder="Ex.: 7,5" defaultValue={filtros.descontoTexto} aria-describedby="ajuda-desconto" />
              <p id="ajuda-desconto" className="mt-1 text-xs text-suave">Sobre o preço de tabela da bateria nova.</p>
            </div>
            <div>
              <Rotulo htmlFor="filtro-preco">Ou preço negociado (R$)</Rotulo>
              <Entrada id="filtro-preco" name="preco" inputMode="decimal" placeholder="Ex.: 465,00" defaultValue={filtros.precoNegociadoTexto} aria-describedby="ajuda-preco" />
              <p id="ajuda-preco" className="mt-1 text-xs text-suave">Se preenchido, o motor calcula o desconto equivalente.</p>
            </div>
            <div>
              <Rotulo htmlFor="filtro-devolucao">Bateria usada</Rotulo>
              <Selecao id="filtro-devolucao" name="devolucao" defaultValue={filtros.devolucao ? "sim" : "nao"}>
                <option value="sim">Cliente devolve a usada</option>
                <option value="nao">Cliente não devolve (cobra adicional)</option>
              </Selecao>
            </div>
          </>
        ) : null}
        <div className="flex items-end">
          <Botao type="submit" className="w-full">
            <SlidersHorizontal className="size-4" aria-hidden />
            {simulador ? "Simular" : "Analisar"}
          </Botao>
        </div>
      </form>
    </Card>
  );
}
