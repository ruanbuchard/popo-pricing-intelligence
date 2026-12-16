import { SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "./card";

/**
 * Popô Design System: barra de contexto. Mostra em uma linha o recorte da análise
 * (data, modalidade, base...) e guarda o formulário completo em "Alterar filtros".
 */
export function BarraContexto({ rotulo, itens, children, aberta = false }: { rotulo: string; itens: Array<{ nome: string; valor: ReactNode }>; children: ReactNode; aberta?: boolean }) {
  return (
    <Card className="mb-4">
      <details open={aberta}>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="sr-only">{rotulo}: </span>
          <ul aria-label={rotulo} className="flex min-w-0 flex-1 flex-wrap gap-2">
            {itens.map((i) => (
              <li key={i.nome} className="rounded-full border border-borda bg-fundo px-3 py-1 text-xs">
                <span className="text-suave">{i.nome}: </span>
                <strong className="font-semibold text-texto">{i.valor}</strong>
              </li>
            ))}
          </ul>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-borda px-3 py-1.5 text-xs font-medium text-primaria">
            <SlidersHorizontal className="size-3.5" aria-hidden />
            Alterar filtros
          </span>
        </summary>
        <div className="border-t border-borda p-4">{children}</div>
      </details>
    </Card>
  );
}
