import { ArrowRight, CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card } from "./card";

/** Popô Design System: indicador (KPI). Ver docs/DESIGN_SYSTEM.md. */
export type TomKpi = "positivo" | "atencao" | "negativo";

const ICONE = { positivo: CircleCheck, atencao: TriangleAlert, negativo: OctagonAlert } as const;
const COR = { positivo: "text-positivo", atencao: "text-atencao", negativo: "text-negativo" } as const;
const ROTULO_TOM = { positivo: "Situação favorável", atencao: "Ponto de atenção", negativo: "Situação crítica" } as const;

export function Kpi({
  titulo,
  valor,
  ajuda,
  detalhe,
  tom,
  href,
  acao = "Ver detalhes",
  children,
  className,
}: {
  titulo: string;
  valor: string;
  ajuda?: ReactNode;
  detalhe?: ReactNode;
  tom?: TomKpi;
  /** Destino com exatamente os registros que fundamentam o número. Sem href, o card não é clicável. */
  href?: string;
  acao?: string;
  children?: ReactNode;
  className?: string;
}) {
  const Icone = tom ? ICONE[tom] : null;
  return (
    <Card className={cn("relative flex flex-col gap-1 p-4", href && "transition-colors hover:border-primaria/40", className)}>
      <p className="text-xs font-medium text-suave">{titulo}</p>
      <p className={cn("flex items-center gap-1.5 text-2xl font-semibold tabular-nums tracking-tight", tom && COR[tom])}>
        {Icone ? <Icone className="size-5 shrink-0" aria-label={ROTULO_TOM[tom!]} role="img" /> : null}
        {valor}
      </p>
      {detalhe ? <div className="text-xs font-medium text-texto">{detalhe}</div> : null}
      {ajuda ? <p className="text-xs text-suave">{ajuda}</p> : null}
      {children}
      {href ? (
        <Link
          href={href}
          className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-medium text-primaria after:absolute after:inset-0 after:rounded-lg hover:underline"
        >
          {acao}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      ) : null}
    </Card>
  );
}
