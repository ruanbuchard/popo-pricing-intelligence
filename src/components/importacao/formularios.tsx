"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/botao";
import { Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { confirmarImportacao, type EstadoImportacao, validarArquivo } from "@/modules/importacao/acoes";

export function FormularioArquivo({ modelos, inicial }: { modelos: Array<{ id: string; titulo: string; aba: string }>; inicial?: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoImportacao, FormData>(validarArquivo, {});
  return (
    <form action={enviar} aria-label="Validar arquivo de importação" className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <Rotulo htmlFor="imp-modelo" obrigatorio>1. Modelo</Rotulo>
        <Selecao id="imp-modelo" name="modelo" defaultValue={inicial ?? modelos[0]?.id}>
          {modelos.map((m) => (
            <option key={m.id} value={m.id}>{m.titulo} (aba “{m.aba}”)</option>
          ))}
        </Selecao>
      </div>
      <div>
        <Rotulo htmlFor="imp-arquivo" obrigatorio>2. Arquivo .xlsx (até 2 MB)</Rotulo>
        <Entrada id="imp-arquivo" name="arquivo" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required />
      </div>
      <Botao type="submit" disabled={pendente}>{pendente ? "Validando..." : "Validar e ver prévia"}</Botao>
      {estado.erro ? <p role="alert" className="text-sm text-negativo sm:col-span-3">{estado.erro}</p> : null}
      <p className="text-xs text-suave sm:col-span-3">Validar não grava nada nos cadastros: o sistema só lê o arquivo, confere cada linha e mostra a prévia.</p>
    </form>
  );
}

export function FormularioConfirmacao({ id, novos }: { id: string; novos: number }) {
  const [estado, enviar, pendente] = useActionState<EstadoImportacao, FormData>(confirmarImportacao, {});
  return (
    <form action={enviar} aria-label="Confirmar importação" className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirmo" value="sim" required className="mt-1" />
        <span>Conferi a prévia e confirmo a gravação de {novos} registro{novos === 1 ? "" : "s"} novo{novos === 1 ? "" : "s"}. Registros existentes não serão alterados.</span>
      </label>
      <div>
        <Botao type="submit" disabled={pendente}>{pendente ? "Gravando..." : `Gravar ${novos} registro${novos === 1 ? "" : "s"}`}</Botao>
      </div>
      {estado.erro ? <p role="alert" className="text-sm text-negativo">{estado.erro}</p> : null}
    </form>
  );
}
