import { Suspense } from "react";
import { Casca } from "@/components/app/casca";
import { exigirUsuario } from "@/lib/auth";

/** Área autenticada: a sessão é conferida no servidor antes de qualquer tela. */
async function AreaProtegida({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  return <Casca usuario={usuario}>{children}</Casca>;
}

export default function LayoutAutenticado({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-suave">Carregando...</div>}>
      <AreaProtegida>{children}</AreaProtegida>
    </Suspense>
  );
}
