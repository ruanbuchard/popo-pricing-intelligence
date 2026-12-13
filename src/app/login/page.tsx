import { BatteryCharging } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

async function ConteudoLogin({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return <FormularioLogin motivo={erro} />;
}

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-marinho-900 text-white">
            <BatteryCharging className="size-5" aria-hidden />
          </span>
          <div>
            <h1 className="text-lg font-semibold">Popô Pricing Intelligence</h1>
            <p className="text-sm text-suave">Preços e rentabilidade de baterias</p>
          </div>
        </div>
        <div className="rounded-lg border border-borda bg-white p-6 shadow-xs">
          <h2 className="mb-4 text-base font-semibold">Entrar na plataforma</h2>
          <Suspense fallback={<p className="text-sm text-suave">Carregando...</p>}>
            <ConteudoLogin searchParams={searchParams as Promise<{ erro?: string }>} />
          </Suspense>
        </div>
        <div className="mt-4">
          <AvisoFicticio />
        </div>
      </div>
    </main>
  );
}
