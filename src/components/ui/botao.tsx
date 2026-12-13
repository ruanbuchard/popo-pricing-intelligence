import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variante = "primario" | "secundario" | "perigo" | "fantasma";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-primaria text-white hover:bg-primaria-escura",
  secundario: "border border-borda bg-white text-texto hover:bg-fundo",
  perigo: "border border-negativo/30 bg-white text-negativo hover:bg-negativo-claro",
  fantasma: "text-suave hover:bg-fundo hover:text-texto",
};

export function classesBotao(variante: Variante = "primario", tamanho: "md" | "sm" = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    tamanho === "md" ? "h-9 px-4 text-sm" : "h-8 px-3 text-xs",
    VARIANTES[variante],
  );
}

export function Botao({
  variante = "primario",
  tamanho = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamanho?: "md" | "sm" }) {
  return <button className={cn(classesBotao(variante, tamanho), className)} {...props} />;
}
