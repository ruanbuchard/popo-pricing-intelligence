"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { classesBotao } from "./botao";
import { cn } from "@/lib/utils";

/**
 * Botão de ação que muda um registro (inativar, arquivar) com confirmação em duas etapas,
 * na própria linha: nada de caixas de diálogo do navegador.
 * Sem JavaScript, o formulário é enviado direto, como antes.
 */
export function AcaoConfirmada({
  acao, rotulo, rotuloAcessivel, icone, pergunta, rotuloConfirmar, perigosa = true,
}: {
  acao: () => void | Promise<void>;
  rotulo: string;
  rotuloAcessivel: string;
  icone?: ReactNode;
  /** Pergunta curta mostrada na confirmação, como "Inativar VOL-60?". */
  pergunta: string;
  rotuloConfirmar: string;
  /** false para ações que só desfazem (reativar): enviam sem confirmação. */
  perigosa?: boolean;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const confirmar = useRef<HTMLButtonElement>(null);
  const abrir = useRef<HTMLButtonElement>(null);
  const voltarFoco = useRef(false);

  useEffect(() => {
    if (confirmando) confirmar.current?.focus();
    else if (voltarFoco.current) {
      abrir.current?.focus();
      voltarFoco.current = false;
    }
  }, [confirmando]);

  const cancelar = () => {
    voltarFoco.current = true;
    setConfirmando(false);
  };

  return (
    <form action={acao} className="inline-flex items-center gap-1">
      {confirmando ? (
        <span role="group" aria-label={pergunta} className="inline-flex items-center gap-1" onKeyDown={(e) => e.key === "Escape" && cancelar()}>
          <span className="text-xs font-medium text-texto">{pergunta}</span>
          <button ref={confirmar} type="submit" className={classesBotao("perigo", "sm")} aria-label={`${rotuloConfirmar}: ${rotuloAcessivel}`}>
            {rotuloConfirmar}
          </button>
          <button type="button" className={classesBotao("fantasma", "sm")} onClick={cancelar}>
            Cancelar
          </button>
        </span>
      ) : (
        <button
          ref={abrir}
          type="submit"
          className={cn(classesBotao("fantasma", "sm"))}
          aria-label={rotuloAcessivel}
          onClick={(e) => {
            if (!perigosa) return;
            e.preventDefault();
            setConfirmando(true);
          }}
        >
          {icone}
          {rotulo}
        </button>
      )}
    </form>
  );
}
