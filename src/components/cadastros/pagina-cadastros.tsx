import { CircleAlert, CircleCheck, Search } from "lucide-react";
import type { ReactNode } from "react";
import { AcessoRestrito, CabecalhoPagina } from "@/components/app/pagina";
import { Botao } from "@/components/ui/botao";
import { Entrada } from "@/components/ui/campo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import type { ChaveEntidade } from "@/modules/cadastros/entidades";
import { hojeSP } from "@/modules/cadastros/formatar";
import { type ParametrosPagina, SecaoCadastro } from "./secao";

type Busca = Record<string, string | string[] | undefined>;

function um(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export async function PaginaCadastros({
  titulo, grupo, descricao, caminho, chaves, searchParams, extra,
}: {
  titulo: string; grupo: string; descricao: string; caminho: string; chaves: ChaveEntidade[];
  searchParams: Promise<Busca>; extra?: ReactNode;
}) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const sp = await searchParams;
  const params: ParametrosPagina = { q: um(sp.q), acao: um(sp.acao), ent: um(sp.ent), id: um(sp.id) };
  const ok = um(sp.ok);
  const erro = um(sp.erro);
  const hoje = hojeSP();
  return (
    <>
      <CabecalhoPagina titulo={titulo} grupo={grupo} descricao={descricao} />
      {ok ? (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-md border border-positivo/20 bg-positivo-claro px-3 py-2 text-sm text-positivo">
          <CircleCheck className="size-4" aria-hidden />
          {ok.slice(0, 200)}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">
          <CircleAlert className="size-4" aria-hidden />
          {erro.slice(0, 200)}
        </p>
      ) : null}
      <form method="get" action={caminho} role="search" className="mb-5 flex max-w-md gap-2">
        <label htmlFor="pesquisa" className="sr-only">
          Pesquisar
        </label>
        <Entrada id="pesquisa" name="q" defaultValue={params.q} placeholder="Pesquisar nesta página" />
        <Botao type="submit" variante="secundario">
          <Search className="size-4" aria-hidden />
          Pesquisar
        </Botao>
      </form>
      {extra}
      <div className="flex flex-col gap-6">
        {chaves.map((chave) => (
          <SecaoCadastro key={chave} chave={chave} caminho={caminho} params={params} hoje={hoje} usuario={usuario} />
        ))}
      </div>
    </>
  );
}
