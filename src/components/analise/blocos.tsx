import { Kpi } from "@/components/ui/kpi";
import { CircleAlert, CircleCheck, CircleHelp, CircleMinus, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import type { Qualidade } from "@/modules/pricing-engine";

/** Card de indicador principal: valor grande, explicação curta sempre visível e qualidade do número. */
export function CartaoIndicador({ titulo, valor, ajuda, qualidade, destaque, href, acao }: { titulo: string; valor: string; ajuda: string; qualidade?: Qualidade; destaque?: ReactNode; href?: string; acao?: string }) {
  return (
    <Kpi titulo={titulo} valor={valor} detalhe={destaque} ajuda={ajuda} href={href} acao={acao}>
      {qualidade ? <QualidadeCurta q={qualidade} /> : null}
    </Kpi>
  );
}

const USO: Record<Qualidade["usoEmpresarial"], string> = {
  liberado: "Definitivo",
  somente_simulacao: "Só simulação",
  bloqueado: "Indicativo (bloqueado)",
};

/** Qualidade de UM indicador: status do pior dado, uso permitido e o que falta. */
export function QualidadeCurta({ q }: { q: Qualidade }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
      <SeloQualidade status={q.status} />
      <Selo tom={q.usoEmpresarial === "liberado" ? "verde" : q.usoEmpresarial === "bloqueado" ? "vermelho" : "neutro"} titulo={q.rotulo}>
        {USO[q.usoEmpresarial]}
      </Selo>
      {q.faltantes.length > 0 ? <span className="text-negativo">Falta: {q.faltantes.join("; ")}</span> : null}
    </div>
  );
}

const TOM = {
  positivo: { classe: "border-positivo/25 bg-positivo-claro text-positivo", Icone: CircleCheck },
  atencao: { classe: "border-atencao/25 bg-atencao-claro text-atencao", Icone: TriangleAlert },
  negativo: { classe: "border-negativo/25 bg-negativo-claro text-negativo", Icone: CircleAlert },
  neutro: { classe: "border-borda bg-fundo text-suave", Icone: CircleHelp },
} as const;

/** Mensagem com ícone e texto (nunca só cor). */
export function Aviso({ tom, titulo, children, papel }: { tom: keyof typeof TOM; titulo: string; children?: ReactNode; papel?: "status" | "note" }) {
  const { classe, Icone } = TOM[tom];
  return (
    <div role={papel ?? "status"} className={cn("flex gap-3 rounded-md border px-4 py-3", classe)}>
      <Icone className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="text-sm">
        <p className="font-semibold">{titulo}</p>
        {children ? <div className="mt-0.5 text-texto/80">{children}</div> : null}
      </div>
    </div>
  );
}

export function Linha({ rotulo, valor, ajuda, forte }: { rotulo: string; valor: ReactNode; ajuda?: string; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-borda/60 py-2 last:border-0">
      <dt className="text-sm text-suave">
        {rotulo}
        {ajuda ? <span className="block text-xs text-suave">{ajuda}</span> : null}
      </dt>
      <dd className={cn("text-right text-sm tabular-nums", forte && "font-semibold text-texto")}>{valor}</dd>
    </div>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 text-xs text-suave">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function SemValor() {
  return <CircleMinus className="inline size-3.5 text-suave" aria-label="sem valor" />;
}

export const TOM_CLASSIFICACAO = {
  atinge_meta: "positivo",
  abaixo_meta: "atencao",
  contribuicao_insuficiente: "negativo",
  contribuicao_nula: "negativo",
  contribuicao_negativa: "negativo",
  dados_insuficientes: "neutro",
} as const;

/** Aviso que mostra só o título (com ícone e texto) e recolhe o detalhe. Popô Design System (UX-3). */
export function AvisoExpansivel({ tom, titulo, children, aberto = false }: { tom: keyof typeof TOM; titulo: string; children: ReactNode; aberto?: boolean }) {
  const { classe, Icone } = TOM[tom];
  return (
    <details open={aberto} className={cn("group rounded-md border", classe)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <Icone className="size-5 shrink-0" aria-hidden />
        <span className="flex-1">{titulo}</span>
        <span className="text-xs font-medium underline underline-offset-2 group-open:hidden">Ver detalhes</span>
        <span className="hidden text-xs font-medium underline underline-offset-2 group-open:inline">Ocultar</span>
      </summary>
      <div className="border-t border-current/15 px-4 py-3 text-sm text-texto">{children}</div>
    </details>
  );
}
