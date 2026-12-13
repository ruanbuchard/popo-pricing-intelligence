import { FlaskConical } from "lucide-react";

/** Identificação permanente e discreta de que os dados são fictícios. */
export function AvisoFicticio({ compacto = false }: { compacto?: boolean }) {
  return (
    <p
      role="note"
      className="flex items-center gap-2 rounded-md border border-atencao/25 bg-atencao-claro px-3 py-1.5 text-xs text-atencao"
    >
      <FlaskConical className="size-3.5 shrink-0" aria-hidden />
      {compacto ? "Dados fictícios" : "Dados fictícios para demonstração. Nenhum número representa a Popô Baterias."}
    </p>
  );
}
