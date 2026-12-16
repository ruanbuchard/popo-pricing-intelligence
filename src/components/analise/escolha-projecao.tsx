import { dataBR } from "@/components/analise/formato";
import { classesBotao } from "@/components/ui/botao";
import { Rotulo, Selecao } from "@/components/ui/campo";
import type { ProjecaoResumo } from "@/modules/dados/projecoes";

/**
 * Seletor de projeção reutilizado na visão executiva, DRE e rentabilidade.
 * Sem projeção escolhida, mostra "Escolha uma projeção": nada é selecionado no lugar do usuário.
 */
export function EscolhaProjecao({
  projecoes,
  action,
  selecionada,
  rotuloBotao,
  ocultos = {},
  id = "projecao",
}: {
  projecoes: ProjecaoResumo[];
  action: string;
  selecionada?: string;
  rotuloBotao: string;
  ocultos?: Record<string, string>;
  id?: string;
}) {
  return (
    <form method="get" action={action} aria-label="Escolha da projeção" className="flex flex-wrap items-end gap-3">
      {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="min-w-64 flex-1 sm:flex-none">
        <Rotulo htmlFor={id}>Projeção de resultado</Rotulo>
        <Selecao id={id} name="projecao" defaultValue={selecionada ?? ""} required>
          {selecionada ? null : <option value="" disabled>Escolha uma projeção</option>}
          {projecoes.map((p) => (
            <option key={p.id} value={p.id}>
              {dataBR(p.competencia).slice(3)} · {p.codigo} · {p.nome}
            </option>
          ))}
        </Selecao>
      </div>
      <button type="submit" className={classesBotao("secundario")}>{rotuloBotao}</button>
    </form>
  );
}
