"use client";

import { LogIn } from "lucide-react";
import { useActionState } from "react";
import { Botao } from "@/components/ui/botao";
import { Entrada, Rotulo } from "@/components/ui/campo";
import { type EstadoLogin, entrar } from "./acoes";

const MOTIVOS: Record<string, string> = {
  inativo: "Seu acesso está desativado. Fale com o Administrador.",
  sem_perfil: "Seu usuário ainda não tem perfil de acesso. Fale com o Administrador.",
};

export function FormularioLogin({ motivo }: { motivo?: string }) {
  const [estado, acao, pendente] = useActionState<EstadoLogin, FormData>(entrar, { erro: motivo ? MOTIVOS[motivo] : undefined });
  return (
    <form action={acao} className="flex flex-col gap-4" noValidate>
      <div>
        <Rotulo htmlFor="email">E-mail</Rotulo>
        <Entrada id="email" name="email" type="email" autoComplete="username" required defaultValue={estado.email} aria-invalid={Boolean(estado.erro)} />
      </div>
      <div>
        <Rotulo htmlFor="senha">Senha</Rotulo>
        <Entrada id="senha" name="senha" type="password" autoComplete="current-password" required aria-invalid={Boolean(estado.erro)} />
      </div>
      {estado.erro ? (
        <p role="alert" className="rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">
          {estado.erro}
        </p>
      ) : null}
      <Botao type="submit" disabled={pendente} className="w-full">
        <LogIn className="size-4" aria-hidden />
        {pendente ? "Entrando..." : "Entrar"}
      </Botao>
    </form>
  );
}
