import type { Metadata } from "next";
import { AcessoRestrito, CabecalhoPagina } from "@/components/app/pagina";
import { CabecalhoCard, Card } from "@/components/ui/card";
import { Selo } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ENTIDADES } from "@/modules/cadastros/entidades";
import { dataHoraBR } from "@/modules/cadastros/formatar";

export const metadata: Metadata = { title: "Auditoria" };

const ACOES = { INSERT: { rotulo: "Criação", tom: "verde" }, UPDATE: { rotulo: "Alteração", tom: "azul" }, DELETE: { rotulo: "Exclusão", tom: "vermelho" } } as const;
const CONTROLE = new Set(["atualizado_em", "atualizado_por", "criado_em", "criado_por"]);

function camposAlterados(antes: Record<string, unknown> | null, depois: Record<string, unknown> | null): string[] {
  if (!antes || !depois) return [];
  return Object.keys(depois).filter((k) => !CONTROLE.has(k) && JSON.stringify(antes[k]) !== JSON.stringify(depois[k]));
}

function nomeTabela(t: string): string {
  return t === "perfis" ? "Perfis de acesso" : (ENTIDADES as Record<string, { titulo: string }>)[t]?.titulo ?? t;
}

export default async function Auditoria() {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const supabase = await createSupabaseServerClient();
  // RLS: só Administrador e Gestor leem a trilha. Os registros são gravados apenas por gatilhos do banco.
  const { data, error } = await supabase
    .from("log_auditoria")
    .select("id,ocorrido_em,autor_id,tabela,registro_id,acao,dados_anteriores,dados_novos")
    .order("ocorrido_em", { ascending: false })
    .limit(100);
  const linhas = (data ?? []) as {
    id: number; ocorrido_em: string; autor_id: string | null; tabela: string; registro_id: string | null; acao: keyof typeof ACOES;
    dados_anteriores: Record<string, unknown> | null; dados_novos: Record<string, unknown> | null;
  }[];
  return (
    <>
      <CabecalhoPagina
        titulo="Auditoria"
        grupo="Administração"
        descricao="Trilha gravada automaticamente pelo banco em toda criação, alteração ou exclusão. Ninguém edita ou apaga estes registros pela aplicação."
      />
      <Card className="overflow-hidden">
        <CabecalhoCard titulo="Últimos 100 eventos" />
        {error ? <p className="px-5 py-6 text-sm text-negativo">Não foi possível ler a auditoria.</p> : null}
        {!error && linhas.length === 0 ? <p className="px-5 py-10 text-center text-sm text-suave">Nenhum evento registrado.</p> : null}
        {linhas.length > 0 ? (
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-fundo text-left text-xs text-suave">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Quando</th>
                  <th scope="col" className="px-4 py-2 font-medium">Ação</th>
                  <th scope="col" className="px-4 py-2 font-medium">Cadastro</th>
                  <th scope="col" className="px-4 py-2 font-medium">Campos alterados</th>
                  <th scope="col" className="px-4 py-2 font-medium">Autor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borda">
                {linhas.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2 whitespace-nowrap tabular-nums">{dataHoraBR(l.ocorrido_em)}</td>
                    <td className="px-4 py-2">
                      <Selo tom={ACOES[l.acao]?.tom ?? "neutro"}>{ACOES[l.acao]?.rotulo ?? l.acao}</Selo>
                    </td>
                    <td className="px-4 py-2">{nomeTabela(l.tabela)}</td>
                    <td className="px-4 py-2 text-suave">{l.acao === "UPDATE" ? camposAlterados(l.dados_anteriores, l.dados_novos).join(", ") || "—" : "—"}</td>
                    <td className="px-4 py-2 font-mono text-xs text-suave">{l.autor_id ? (l.autor_id === usuario.id ? "Você" : `${l.autor_id.slice(0, 8)}…`) : "Sistema"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>
    </>
  );
}
