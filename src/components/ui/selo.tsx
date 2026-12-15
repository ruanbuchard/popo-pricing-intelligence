import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tom = "neutro" | "azul" | "verde" | "ambar" | "vermelho";

const TONS: Record<Tom, string> = {
  neutro: "bg-fundo text-suave border-borda",
  azul: "bg-primaria-clara text-primaria-escura border-primaria/20",
  verde: "bg-positivo-claro text-positivo border-positivo/20",
  ambar: "bg-atencao-claro text-atencao border-atencao/25",
  vermelho: "bg-negativo-claro text-negativo border-negativo/20",
};

export function Selo({ tom = "neutro", children, titulo, quebrar }: { tom?: Tom; children: ReactNode; titulo?: string; quebrar?: boolean }) {
  return (
    <span title={titulo} className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", quebrar ? "rounded-md text-right whitespace-normal" : "whitespace-nowrap", TONS[tom])}>
      {children}
    </span>
  );
}

const QUALIDADE: Record<string, { tom: Tom; rotulo: string; titulo: string }> = {
  confirmada: { tom: "verde", rotulo: "Confirmada", titulo: "Dado conferido em documento da empresa" },
  estimada: { tom: "azul", rotulo: "Estimada", titulo: "Estimativa: serve para simulação" },
  ficticia: { tom: "ambar", rotulo: "Fictícia", titulo: "Valor inventado para demonstração" },
  pendente: { tom: "vermelho", rotulo: "Pendente", titulo: "Sem valor: nunca é tratado como zero" },
};

export function SeloQualidade({ status }: { status: string }) {
  const q = QUALIDADE[status] ?? { tom: "neutro" as Tom, rotulo: status, titulo: "" };
  return (
    <Selo tom={q.tom} titulo={q.titulo}>
      {q.rotulo}
    </Selo>
  );
}
