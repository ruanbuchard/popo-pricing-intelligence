"use client";

import { type InputHTMLAttributes, useState } from "react";
import { Entrada } from "./campo";

/** "2026-12-17" → "17/12/2026"; outro formato → null. */
export function dataISOParaBR(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

/**
 * QA-04: o campo de data nativo segue o idioma do navegador (em inglês mostra
 * 12/17/2026). O valor enviado continua ISO; abaixo do campo mostramos a data
 * escolhida em dd/mm/aaaa, para a leitura bater com o resto da tela.
 */
export function EntradaData({ defaultValue, id, "aria-describedby": descrito, onChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "defaultValue"> & { id: string; defaultValue?: string }) {
  const [valor, setValor] = useState(defaultValue ?? "");
  const br = dataISOParaBR(valor);
  const idLeitura = `${id}-data-br`;
  return (
    <>
      <Entrada
        {...props}
        id={id}
        type="date"
        lang="pt-BR"
        defaultValue={defaultValue}
        aria-describedby={[descrito, br ? idLeitura : null].filter(Boolean).join(" ") || undefined}
        onChange={(e) => {
          setValor(e.currentTarget.value);
          onChange?.(e);
        }}
      />
      {br ? (
        <p id={idLeitura} className="mt-1 text-xs text-suave" data-testid="data-br">
          {br}
        </p>
      ) : null}
    </>
  );
}
