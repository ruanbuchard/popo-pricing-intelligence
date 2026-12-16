import Link from "next/link";
import { cn } from "@/lib/utils";

/** Popô Design System: abas de navegação por URL (cada aba é um link; o estado fica no endereço). */
export function Abas({ rotulo, itens }: { rotulo: string; itens: Array<{ href: string; texto: string; ativa: boolean }> }) {
  return (
    <nav aria-label={rotulo} className="mb-4 border-b border-borda">
      <ul className="-mb-px flex flex-wrap gap-1">
        {itens.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={i.ativa ? "page" : undefined}
              className={cn(
                "inline-block border-b-2 px-4 py-2.5 text-sm font-medium",
                i.ativa ? "border-primaria text-primaria-escura" : "border-transparent text-suave hover:border-borda hover:text-texto",
              )}
            >
              {i.texto}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
