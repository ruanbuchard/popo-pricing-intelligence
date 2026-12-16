import { estadoIA } from "@/modules/ia/config";
import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/app/pagina";
import { CabecalhoCard, Card } from "@/components/ui/card";
import { Selo } from "@/components/ui/selo";
import { ROTULO_PAPEL, exigirUsuario } from "@/lib/auth";
import { checkServerEnv, projetoSupabase } from "@/lib/env";
import { versaoAplicacao } from "@/lib/versao";
import { VERSAO_MOTOR } from "@/modules/pricing-engine";

export const metadata: Metadata = { title: "Configurações" };

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
      <dt className="text-suave">{rotulo}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

export default async function Configuracoes() {
  const usuario = await exigirUsuario();
  const env = checkServerEnv();
  const ia = estadoIA();
  return (
    <>
      <CabecalhoPagina titulo="Configurações" grupo="Administração" descricao="Seu perfil e as informações da aplicação. A gestão completa de usuários pela interface fica para uma fase futura." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CabecalhoCard titulo="Seu perfil" />
          <dl className="divide-y divide-borda">
            <Linha rotulo="Nome">{usuario.nome}</Linha>
            <Linha rotulo="E-mail">{usuario.email}</Linha>
            <Linha rotulo="Perfil">{ROTULO_PAPEL[usuario.papel]}</Linha>
          </dl>
        </Card>
        <Card>
          <CabecalhoCard titulo="Aplicação" />
          <dl className="divide-y divide-borda">
            <Linha rotulo="Versão">{versaoAplicacao()}</Linha>
            <Linha rotulo="Motor financeiro">{VERSAO_MOTOR}</Linha>
            <Linha rotulo="Ambiente">{env.ok ? env.env.APP_ENV : "configuração inválida"}</Linha>
            <Linha rotulo="Projeto Supabase">{env.ok ? (projetoSupabase(env.env.NEXT_PUBLIC_SUPABASE_URL) ?? "local") : "—"}</Linha>
            <Linha rotulo="Analista IA">
              {ia.ativa ? <Selo tom="verde">Ativo, só sob pedido</Selo> : <Selo tom="ambar">Desativado</Selo>}
              {ia.ativa ? null : <span className="ml-2 text-xs text-suave">{ia.motivo}</span>}
            </Linha>
            <Linha rotulo="Dados">
              <Selo tom="ambar">Fictícios</Selo>
            </Linha>
          </dl>
        </Card>
      </div>
    </>
  );
}
