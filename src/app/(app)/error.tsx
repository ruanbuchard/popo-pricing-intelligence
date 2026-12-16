"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { classesBotao } from "@/components/ui/botao";

/**
 * Erro inesperado em uma tela interna. Não mostra detalhes técnicos: só orienta.
 * O código de referência (digest) permite achar o erro no log do servidor.
 */
export default function ErroTela({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto mt-8 max-w-xl rounded-lg border border-negativo/20 bg-white p-6 shadow-xs">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-negativo" aria-hidden />
        <div>
          <h1 className="text-lg font-semibold text-texto">Não foi possível abrir esta tela</h1>
          <p className="mt-1 text-sm text-suave">
            Algo falhou ao carregar os dados. Nenhum cadastro foi alterado. Tente de novo; se o problema continuar, volte ao dashboard e avise o administrador.
          </p>
          {error.digest ? <p className="mt-2 text-xs text-suave">Código de referência: {error.digest}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={reset} className={classesBotao("primario")}>
              <RotateCcw className="size-4" aria-hidden />
              Tentar de novo
            </button>
            <Link href="/" className={classesBotao("secundario")}>Ir para o dashboard</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
