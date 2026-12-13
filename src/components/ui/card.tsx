import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-borda bg-white shadow-xs", className)} {...props} />;
}

export function CabecalhoCard({ titulo, descricao, acoes, id }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-borda px-5 py-4">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-semibold text-texto">
          {titulo}
        </h2>
        {descricao ? <p className="mt-0.5 text-sm text-suave">{descricao}</p> : null}
      </div>
      {acoes ? <div className="flex items-center gap-2">{acoes}</div> : null}
    </div>
  );
}
