import { mensagemErroSegura } from "@/modules/analise/contexto-navegacao";
import { CreditCard, Factory } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CabecalhoPagina } from "@/components/app/pagina";
import { CabecalhoCard, Card } from "@/components/ui/card";
import { SeloQualidade } from "@/components/ui/selo";
import { ROTULO_PAPEL, exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ENTIDADES } from "@/modules/cadastros/entidades";
import { hojeSP } from "@/modules/cadastros/formatar";
import { listar } from "@/modules/cadastros/leitura";
import { custoVigente } from "@/modules/dados/parametros";
import { paraDadoSeguro } from "@/modules/dados/numerico";
import { Aviso } from "@/components/analise/blocos";
import { CabecalhoPainel, ConteudoPainel, FiltrosDashboard } from "@/components/painel/pagina-painel";
import { carregarDashboard, lerFiltrosPainel } from "@/modules/analise/painel";
import { AnaliseIA } from "@/components/ia/analise-ia";
import { estadoIA } from "@/modules/ia/config";
import { Abas } from "@/components/ui/abas";
import { VisaoExecutiva } from "@/components/painel/visao-executiva";
import { type EscolhaProjecao as EscolhaProjecaoTipo, escolherProjecao, lerAba, lerFiltroRanking, projecaoPedida } from "@/modules/analise/painel-navegacao";
import { listarProjecoes, type ProjecaoResumo } from "@/modules/dados/projecoes";
import { analisarProjecaoDRE, lerFiltrosDRE } from "@/modules/analise/resultado";
import { analisarRentabilidade } from "@/modules/analise/rentabilidade";

export const metadata: Metadata = { title: "Dashboard" };

function Indicador({ rotulo, valor, icone, href }: { rotulo: string; valor: number; icone: ReactNode; href: string }) {
  return (
    <Link href={href} className="rounded-lg border border-borda bg-white p-4 shadow-xs transition-colors hover:border-primaria/40">
      <div className="flex items-center justify-between text-suave">
        <span className="text-xs font-medium">{rotulo}</span>
        {icone}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{valor}</p>
    </Link>
  );
}

function parametrosPainel(p: Awaited<ReturnType<typeof carregarDashboard>>["painel"]): Record<string, string> {
  const c = p.contexto;
  const q: Record<string, string> = { data: c.dataReferencia, condicao: c.modalidade.codigo, base: c.baseCusto };
  if (c.categoria) q.categoria = c.categoria;
  if (c.fornecedor) q.fornecedor = c.fornecedor.id;
  return q;
}

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) {
    return (
      <>
        <CabecalhoPagina titulo={`Olá, ${usuario.nome.split(" ")[0]}`} grupo="Visão gerencial" />
        <Card className="max-w-2xl p-6">
          <p className="text-sm">
            Você entrou como <strong>{ROTULO_PAPEL[usuario.papel]}</strong>. Custos, despesas, margens e parâmetros financeiros são visíveis só para o Gestor e o Administrador.
          </p>
          <p className="mt-2 text-sm text-suave">
            O MVP é voltado ao proprietário e ao gestor financeiro. A consulta comercial do Vendedor é uma funcionalidade futura.
          </p>
        </Card>
      </>
    );
  }

  const supabase = await createSupabaseServerClient();
  const ia = estadoIA();
  const hoje = hojeSP();
  const busca = await searchParams;
  const aba = lerAba(busca);
  const abas = (
    <Abas
      rotulo="Visões do dashboard"
      itens={[
        { href: "/?aba=executiva", texto: "Visão executiva", ativa: aba === "executiva" },
        { href: "/?aba=custos", texto: "Custos e precificação", ativa: aba === "custos" },
      ]}
    />
  );

  if (aba === "executiva") {
    const fDRE = lerFiltrosDRE(busca);
    type Dados = { projecoes: ProjecaoResumo[]; escolha: EscolhaProjecaoTipo; analise: Awaited<ReturnType<typeof analisarProjecaoDRE>>["analise"]; rent: Awaited<ReturnType<typeof analisarRentabilidade>>["analise"] };
    let dados: Dados | null = null;
    let erroExecutivo: string | null = null;
    try {
      const projecoes = await listarProjecoes(supabase);
      const escolha = escolherProjecao(projecoes, projecaoPedida(busca), hoje);
      let analise: Dados["analise"] = null;
      let rent: Dados["rent"] = null;
      if (escolha.id) {
        analise = (await analisarProjecaoDRE(supabase, { ...fDRE, projecao: escolha.id, ajustes: {} })).analise;
        // Retorno só da MESMA projeção (id explícito): nunca de outro mês ou cenário.
        rent = (await analisarRentabilidade(supabase, escolha.id)).analise;
      }
      dados = { projecoes, escolha, analise, rent };
    } catch (e) {
      erroExecutivo = mensagemErroSegura("dashboard-executivo", e);
    }
    const conteudo = dados ? (
      <VisaoExecutiva projecoes={dados.projecoes} analise={dados.analise} rentabilidade={dados.rent} situacao={dados.escolha.situacao} hoje={hoje} />
    ) : (
      <Aviso tom="negativo" titulo="Não foi possível montar a visão executiva">{erroExecutivo}</Aviso>
    );
    return (
      <>
        <CabecalhoPainel />
        {abas}
        {conteudo}
      </>
    );
  }

  const filtros = lerFiltrosPainel(busca, hoje);
  const filtroRanking = lerFiltroRanking(busca);
  let painel: Awaited<ReturnType<typeof carregarDashboard>> | null = null;
  let erroPainel: string | null = null;
  try {
    painel = await carregarDashboard(supabase, filtros);
  } catch (e) {
    erroPainel = mensagemErroSegura("dashboard", e);
  }
  const [produtos, fornecedores, condicoes, aquisicao, reposicao, precos, ...outras] = await Promise.all([
    listar(supabase, "produtos"),
    listar(supabase, "fornecedores"),
    listar(supabase, "condicoes_pagamento"),
    listar(supabase, "custos_aquisicao"),
    listar(supabase, "custos_reposicao"),
    listar(supabase, "precos_tabela"),
    listar(supabase, "tributos_venda"),
    listar(supabase, "despesas_variaveis"),
    listar(supabase, "despesas_fixas"),
  ]);
  const vigente = (l: Record<string, unknown>) => String(l.vigencia_inicio) <= hoje && (!l.vigencia_fim || String(l.vigencia_fim) >= hoje);
  const ativos = produtos.filter((p) => p.ativo !== false);
  const pendencias = ativos
    .map((p) => {
      const faltas: string[] = [];
      if (custoVigente(aquisicao.filter((c) => c.produto_id === p.id), hoje, "Custo").valor === null) faltas.push("custo de aquisição");
      if (custoVigente(reposicao.filter((c) => c.produto_id === p.id), hoje, "Custo").valor === null) faltas.push("custo de reposição");
      const preco = precos.find((x) => x.produto_id === p.id && vigente(x));
      if (!preco || paraDadoSeguro(preco.preco, preco.status_dado, "Preço").valor === null) faltas.push("preço de tabela");
      return { p, faltas };
    })
    .filter((x) => x.faltas.length > 0);

  const tabelasQualidade = [
    { titulo: ENTIDADES.custos_aquisicao.titulo, linhas: aquisicao },
    { titulo: ENTIDADES.custos_reposicao.titulo, linhas: reposicao },
    { titulo: ENTIDADES.precos_tabela.titulo, linhas: precos },
    { titulo: ENTIDADES.condicoes_pagamento.titulo, linhas: condicoes },
    { titulo: ENTIDADES.tributos_venda.titulo, linhas: outras[0]! },
    { titulo: ENTIDADES.despesas_variaveis.titulo, linhas: outras[1]! },
    { titulo: ENTIDADES.despesas_fixas.titulo, linhas: outras[2]! },
  ];
  const STATUS = ["confirmada", "estimada", "ficticia", "pendente"] as const;

  return (
    <>
      <CabecalhoPainel />
      {abas}
      {filtros.erros.map((e) => (
        <div key={e} className="mb-4"><Aviso tom="atencao" titulo={e} papel="note" /></div>
      ))}
      {painel ? (
        <>
          <FiltrosDashboard f={filtros} p={painel.painel} opcoes={painel.opcoes} />
          <ConteudoPainel
            p={painel.painel}
            tecnico={usuario.papel === "admin"}
            filtro={filtroRanking}
            analista={
              <AnaliseIA
                tipo="catalogo"
                rotulo="Analisar com IA"
                parametros={parametrosPainel(painel.painel)}
                disponivel={ia.ativa}
                motivoIndisponivel={ia.ativa ? undefined : ia.motivo}
              />
            }
          />
        </>
      ) : (
        <Aviso tom="negativo" titulo="Não foi possível montar o dashboard">{erroPainel}</Aviso>
      )}
      <details className="mt-8 rounded-lg border border-borda bg-white shadow-xs">
        <summary className="cursor-pointer px-5 py-3 text-sm font-semibold">Parâmetros e qualidade dos dados</summary>
        <div className="flex min-w-0 flex-col gap-6 border-t border-borda p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Indicador rotulo="Fornecedores ativos" valor={fornecedores.filter((f) => f.ativo !== false).length} href="/cadastros/fornecedores" icone={<Factory className="size-4" aria-hidden />} />
            <Indicador rotulo="Taxas de recebimento vigentes" valor={condicoes.filter(vigente).length} href="/configuracoes/despesas-variaveis#condicoes_pagamento" icone={<CreditCard className="size-4" aria-hidden />} />
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Card>
              <CabecalhoCard titulo="Qualidade dos dados" descricao="Quantidade de registros por status. Resultados com dados estimados ou fictícios nunca são definitivos." />
              <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-fundo text-left text-xs text-suave">
                    <tr>
                      <th scope="col" className="px-4 py-2 font-medium">Cadastro</th>
                      {STATUS.map((s) => (
                        <th key={s} scope="col" className="px-3 py-2 text-right font-medium">
                          <SeloQualidade status={s} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-borda">
                    {tabelasQualidade.map((t) => (
                      <tr key={t.titulo}>
                        <td className="px-4 py-2">{t.titulo}</td>
                        {STATUS.map((s) => (
                          <td key={s} className="px-3 py-2 text-right tabular-nums">
                            {t.linhas.filter((l) => l.status_dado === s).length}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card>
              <CabecalhoCard titulo="Baterias com dados pendentes" descricao="Sem esses dados, o preço fica indicativo. Nada é tratado como zero." />
              {pendencias.length === 0 ? (
                <p className="px-5 py-6 text-sm text-suave">Nenhuma pendência nos cadastros vigentes.</p>
              ) : (
                <ul className="divide-y divide-borda">
                  {pendencias.map(({ p, faltas }) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
                      <span>
                        {String(p.codigo)} · {String(p.marca)} {String(p.modelo)}
                      </span>
                      <span className="text-xs text-atencao">Falta: {faltas.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </details>
    </>
  );
}
