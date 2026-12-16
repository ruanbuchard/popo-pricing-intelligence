import { CircleCheck, CircleHelp, OctagonAlert, TriangleAlert } from "lucide-react";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Decimal } from "@/modules/pricing-engine";
import { type ChaveRegua, ROTULO_REGUA, type Regua, type TomRegua } from "@/modules/analise/regua-precos";
import { Aviso, Nota } from "./blocos";
import { moeda } from "./formato";

const COR_ATUAL: Record<TomRegua, string> = { negativo: "bg-negativo", atencao: "bg-atencao", positivo: "bg-positivo", neutro: "bg-suave" };
const TEXTO_ATUAL: Record<TomRegua, string> = { negativo: "text-negativo", atencao: "text-atencao", positivo: "text-positivo", neutro: "text-suave" };
const ICONE_ATUAL = { negativo: OctagonAlert, atencao: TriangleAlert, positivo: CircleCheck, neutro: CircleHelp } as const;
const SITUACAO_ATUAL: Record<TomRegua, string> = {
  negativo: "Situação crítica",
  atencao: "Ponto de atenção",
  positivo: "Meta atingida",
  neutro: "Sem conclusão: faltam dados",
};
/** Referências sempre neutras/institucionais: o preço-alvo sozinho não é situação favorável. */
const COR_REF: Record<Exclude<ChaveRegua, "atual">, string> = { cobertura: "bg-suave", equilibrio: "bg-marinho-700", alvo: "bg-primaria" };
const FAIXA = ["bg-borda", "bg-fundo", "bg-borda/60", "bg-fundo"];

function corMarcador(chaves: ChaveRegua[], tom: TomRegua) {
  if (chaves.includes("atual")) return COR_ATUAL[tom];
  return COR_REF[chaves[0] as Exclude<ChaveRegua, "atual">];
}

export function ReguaPrecos({ regua: r, atual }: { regua: Regua; atual: string | null }) {
  return (
    <Card>
      <CabecalhoCard
        titulo="Onde está o preço atual"
        descricao="Preço atual comparado aos limites calculados pelo motor, na modalidade e base de custo escolhidas. Cor só no preço atual; as referências são neutras."
      />
      <div className="px-5 py-4">
        {!r.suficiente ? (
          <Aviso tom="neutro" titulo="Régua indisponível" papel="note">
            {r.motivo}
            {r.avisos.length ? <ul className="mt-1 list-disc pl-5">{r.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
          </Aviso>
        ) : (
          <Conteudo r={r} atual={atual} />
        )}
      </div>
    </Card>
  );
}

function Conteudo({ r, atual }: { r: Extract<Regua, { suficiente: true }>; atual: string | null }) {
  const Icone = ICONE_ATUAL[r.tomAtual];
  const mAtual = r.marcadores.find((m) => m.chaves.includes("atual"))!;
  const descricao = r.marcadores.map((m) => `${m.chaves.map((c) => ROTULO_REGUA[c]).join(" e ")}: ${moeda(m.valor)}`).join("; ");
  return (
    <>
      <p className={cn("mb-3 flex items-center gap-1.5 text-sm font-semibold", TEXTO_ATUAL[r.tomAtual])}>
        <Icone className="size-4" aria-hidden />
        Preço atual {moeda(mAtual.valor)} · {SITUACAO_ATUAL[r.tomAtual]}
      </p>
      <div role="img" aria-label={`Régua de preços. ${descricao}.`} className="relative mx-2 mt-8 mb-2 h-4">
        <div className="absolute inset-0 overflow-hidden rounded-full border border-borda bg-white">
          {r.faixas?.map((f, i) => (
            <div key={f.rotulo} className={cn("absolute inset-y-0", FAIXA[i])} style={{ left: `${f.de}%`, width: `${Math.max(0, f.ate - f.de)}%` }} />
          ))}
        </div>
        {r.marcadores.map((m) => {
          const ehAtual = m.chaves.includes("atual");
          return (
            <div key={m.chaves.join("-")} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${m.posicao}%` }}>
              <span className={cn("block rounded-full ring-2 ring-white", corMarcador(m.chaves, r.tomAtual), ehAtual ? "size-5" : "h-6 w-1.5 rounded-sm")} />
              {ehAtual ? (
                <span className={cn("absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-xs font-semibold", TEXTO_ATUAL[r.tomAtual])}>
                  {m.foraDaEscala ? (m.foraDaEscala === "acima" ? "Atual →" : "← Atual") : "Atual"}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <ol aria-label="Valores da régua, do menor para o maior" className="mt-5 divide-y divide-borda/60 text-sm">
        {r.marcadores.map((m) => {
          const ehAtual = m.chaves.includes("atual");
          const dif = atual && !ehAtual ? new Decimal(m.valor).minus(atual) : null;
          return (
            <li key={m.chaves.join("-")} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1.5">
              <span className={cn("size-2.5 shrink-0 rounded-full", corMarcador(m.chaves, r.tomAtual))} aria-hidden />
              <span className={cn("flex-1", ehAtual && "font-semibold")}>{m.chaves.map((c) => ROTULO_REGUA[c]).join(" = ")}</span>
              <span className="font-semibold tabular-nums">{moeda(m.valor)}</span>
              <span className="w-full text-xs text-suave tabular-nums sm:w-56 sm:text-right">
                {dif === null ? (ehAtual ? "Preço de tabela vigente" : "") : dif.isZero() ? "Igual ao preço atual" : `${moeda(dif.abs().toFixed())} ${dif.gt(0) ? "acima" : "abaixo"} do preço atual`}
              </span>
            </li>
          );
        })}
      </ol>
      {r.faixas ? (
        <p className="mt-2 text-xs text-suave">
          Faixas, da esquerda para a direita: {r.faixas.map((f) => f.rotulo.toLowerCase()).join("; ")}.
        </p>
      ) : null}
      <div className="mt-2 space-y-1">
        {r.avisos.map((a) => <Nota key={a}>{a}</Nota>)}
        <Nota>Distâncias em reais calculadas sobre os valores exatos do motor e arredondadas ao centavo só para exibição.</Nota>
      </div>
    </>
  );
}
