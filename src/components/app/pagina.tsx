import { Construction, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Selo } from "@/components/ui/selo";

export function CabecalhoPagina({ titulo, descricao, grupo, acoes }: { titulo: string; descricao?: ReactNode; grupo?: string; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {grupo ? <p className="text-xs font-medium tracking-wide text-primaria uppercase">{grupo}</p> : null}
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao ? <p className="mt-1 max-w-3xl text-sm text-suave">{descricao}</p> : null}
      </div>
      {acoes}
    </div>
  );
}

export function AcessoRestrito() {
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <Lock className="mx-auto size-8 text-suave" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">Acesso restrito</h1>
      <p className="mt-1 text-sm text-suave">
        Custos, despesas, margens e parâmetros financeiros são visíveis só para o Gestor e o Administrador.
      </p>
    </Card>
  );
}

export function EmDesenvolvimento({ titulo, fase, descricao, grupo }: { titulo: string; fase: string; descricao: string; grupo: string }) {
  return (
    <>
      <CabecalhoPagina titulo={titulo} grupo={grupo} />
      <Card className="max-w-2xl p-8">
        <div className="flex items-center gap-3">
          <Construction className="size-6 text-atencao" aria-hidden />
          <Selo tom="ambar">Em desenvolvimento · {fase}</Selo>
        </div>
        <p className="mt-4 text-sm text-texto">{descricao}</p>
        <p className="mt-2 text-sm text-suave">
          Esta tela ainda não calcula nem exibe resultados. Nenhum número aparece aqui até a funcionalidade ser entregue e testada.
        </p>
      </Card>
    </>
  );
}
