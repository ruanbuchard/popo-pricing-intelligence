import type { Metadata } from "next";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { CabecalhoPagina } from "@/components/app/pagina";
import { PainelAnalista } from "@/components/ia/painel-analista";
import { Card } from "@/components/ui/card";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listarCondicoes, listarProdutos } from "@/modules/analise/precificacao";
import { hojeSP } from "@/modules/cadastros/formatar";
import { estadoIA } from "@/modules/ia/config";

export const metadata: Metadata = { title: "Analista IA" };

export default async function Pagina() {
  const usuario = await exigirUsuario();
  const cabecalho = (
    <CabecalhoPagina
      grupo="Inteligência financeira"
      titulo="Analista IA"
      descricao="Consultor financeiro com IA: interpreta os indicadores já calculados pelo motor, aponta riscos e sugere prioridades. A IA não calcula preços, não altera cadastros e a decisão é sempre sua."
      acoes={<AvisoFicticio />}
    />
  );
  if (!podeVerFinanceiro(usuario.papel)) {
    return (
      <>
        {cabecalho}
        <Card className="max-w-2xl p-6 text-sm">O analista financeiro é exclusivo para o Administrador e o Gestor.</Card>
      </>
    );
  }
  const hoje = hojeSP();
  const client = await createSupabaseServerClient();
  const [produtos, condicoes] = await Promise.all([listarProdutos(client), listarCondicoes(client, hoje)]);
  const ia = estadoIA();
  return (
    <>
      {cabecalho}
      <PainelAnalista
        produtos={produtos.filter((p) => p.ativo).map((p) => ({ id: p.id, rotulo: `${p.codigo} · ${p.marca} ${p.modelo}` }))}
        condicoes={condicoes.map((c) => ({ codigo: c.codigo, nome: c.nome }))}
        data={hoje}
        disponivel={ia.ativa}
        motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
      />
    </>
  );
}
