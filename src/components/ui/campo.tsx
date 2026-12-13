import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const BASE =
  "block w-full rounded-md border border-borda bg-white px-3 text-sm text-texto placeholder:text-suave/70 focus:border-primaria focus:outline-none focus:ring-2 focus:ring-primaria/20 aria-invalid:border-negativo";

export function Entrada({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(BASE, "h-9", className)} {...props} />;
}

export function Selecao({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(BASE, "h-9", className)} {...props} />;
}

export function AreaTexto({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(BASE, "min-h-16 py-2", className)} {...props} />;
}

export function Rotulo({ htmlFor, children, obrigatorio }: { htmlFor: string; children: ReactNode; obrigatorio?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-texto">
      {children}
      {obrigatorio ? <span className="text-negativo" aria-hidden> *</span> : null}
    </label>
  );
}
