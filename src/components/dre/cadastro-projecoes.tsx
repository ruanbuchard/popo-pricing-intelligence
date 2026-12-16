import { AcaoConfirmada } from "@/components/ui/acao-confirmada";
import Link from "next/link";
import { Archive, ArchiveRestore, CircleAlert, CircleCheck } from "lucide-react";
import { dataBR } from "@/components/analise/formato";
import { classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { SeloQualidade } from "@/components/ui/selo";
import { cn } from "@/lib/utils";
import { listarProdutos } from "@/modules/analise/precificacao";
import { type Busca } from "@/modules/analise/parametros-url";
import { carregarProjecaoParaEdicao, listarProjecoesCadastro } from "@/modules/dados/projecoes";
import { arquivarProjecao } from "@/modules/projecoes/acoes";
import { Decimal } from "@/modules/pricing-engine";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FormularioDuplicacao, FormularioProjecao, type OpcaoCondicao } from "./formulario-projecao";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const um = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);

/** Texto decimal gravado → campo em formato brasileiro (sem zeros sobrando). */
function paraCampo(v: string | null | undefined, vezes100 = false): string {
  if (v === null || v === undefined || v === "") return "";
  const d = vezes100 ? new Decimal(v).times(100) : new Decimal(v);
  return d.toFixed().replace(".", ",");
}

async function listarCondicoesCadastro(client: SupabaseClient): Promise<OpcaoCondicao[]> {
  const { data, error } = await client.from("condicoes_pagamento").select("codigo,nome,vigencia_inicio").order("vigencia_inicio", { ascending: false });
  if (error) throw new Error(`Falha ao listar modalidades: ${error.message}`);
  const vistos = new Map<string, string>();
  for (const c of data ?? []) if (!vistos.has(String(c.codigo))) vistos.set(String(c.codigo), String(c.nome));
  return [...vistos.entries()].map(([codigo, nome]) => ({ codigo, nome }));
}

/**
 * Fase 11 (F10-R01): cadastro de projeções dentro da DRE gerencial.
 * Criação, edição, duplicação de cenário e arquivamento. A gravação é uma
 * única transação no banco (função `salvar_projecao`), com auditoria.
 */
export async function CadastroProjecoes({ client, busca }: { client: SupabaseClient; busca: Busca }) {
  const nova = um(busca.nova);
  const editar = um(busca.editar);
  const duplicar = um(busca.duplicar);
  const ok = um(busca.ok);
  const erro = um(busca.erro);
  const [projecoes, produtos, condicoes] = await Promise.all([listarProjecoesCadastro(client), listarProdutos(client), listarCondicoesCadastro(client)]);
  const opcoesProduto = produtos.filter((p) => p.ativo !== false).map((p) => ({ id: p.id, rotulo: `${p.codigo} · ${p.marca} ${p.modelo}` }));

  let formulario: React.ReactNode = null;
  if (nova === "consolidado" || nova === "composicao") {
    formulario = <FormularioProjecao key={`nova-${nova}`} modo={nova} iniciais={{ status_dado: "ficticia" }} produtos={opcoesProduto} condicoes={condicoes} />;
  } else if (editar && UUID.test(editar)) {
    const p = await carregarProjecaoParaEdicao(client, editar);
    if (p) {
      const c = p.cabecalho;
      const iniciais: Record<string, string> = {};
      for (const [k, x] of Object.entries(c)) iniciais[k] = x ?? "";
      for (const k of ["receita_bruta", "descontos", "tributos", "cmv", "despesas_variaveis", "taxas_financeiras", "despesas_fixas"]) iniciais[k] = paraCampo(c[k]);
      for (const i of p.itens) {
        iniciais[`q_${i.produto_id}`] = paraCampo(i.quantidade);
        iniciais[`p_${i.produto_id}`] = paraCampo(i.preco_venda);
        iniciais[`d_${i.produto_id}`] = paraCampo(i.desconto, true);
        iniciais[`c_${i.produto_id}`] = paraCampo(i.custo_unitario);
      }
      for (const m of p.modalidades) iniciais[`m_${m.condicao_codigo}`] = paraCampo(m.participacao, true);
      const modo = c.modo === "composicao" ? "composicao" : "consolidado";
      formulario = <FormularioProjecao key={`editar-${editar}`} modo={modo} id={editar} iniciais={iniciais} produtos={opcoesProduto} condicoes={condicoes} />;
    }
  } else if (duplicar && UUID.test(duplicar)) {
    const origem = projecoes.find((p) => p.id === duplicar);
    if (origem) formulario = <FormularioDuplicacao key={`dup-${duplicar}`} origem={origem.id} codigo={origem.codigo} />;
  }

  return (
    <Card className="mb-6 p-5" id="cadastro-projecoes">
      <CabecalhoCard
        titulo="Cadastro de projeções"
        descricao="Premissas mensais da DRE gerencial: agregadas (valores do mês) ou por composição de vendas (baterias, preços, custos e modalidades). Planejamento, não vendas realizadas."
      />
      {ok ? (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-md border border-positivo/20 bg-positivo-claro px-3 py-2 text-sm text-positivo">
          <CircleCheck className="size-4" aria-hidden />
          {ok.slice(0, 200)}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">
          <CircleAlert className="size-4" aria-hidden />
          {erro.slice(0, 200)}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/inteligencia/dre?nova=consolidado#cadastro-projecoes" className={classesBotao("secundario")}>Nova projeção agregada</Link>
        <Link href="/inteligencia/dre?nova=composicao#cadastro-projecoes" className={classesBotao("secundario")}>Nova projeção por composição</Link>
      </div>
      {formulario}
      <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-4 relative overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Projeções cadastradas</caption>
          <thead>
            <tr className="border-b border-borda text-left text-xs text-suave">
              <th scope="col" className="py-2 pr-3 font-medium">Código</th>
              <th scope="col" className="py-2 pr-3 font-medium">Nome</th>
              <th scope="col" className="py-2 pr-3 font-medium">Mês</th>
              <th scope="col" className="py-2 pr-3 font-medium">Modo</th>
              <th scope="col" className="py-2 pr-3 font-medium">Qualidade</th>
              <th scope="col" className="py-2 pr-3 font-medium">Situação</th>
              <th scope="col" className="py-2 font-medium"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {projecoes.map((p) => (
              <tr key={p.id} className={cn("border-b border-borda/60 last:border-0", !p.ativo && "text-suave")}>
                <th scope="row" className="py-2 pr-3 text-left font-medium">{p.codigo}</th>
                <td className="py-2 pr-3">{p.nome}</td>
                <td className="py-2 pr-3">{dataBR(p.competencia).slice(3)}</td>
                <td className="py-2 pr-3">{p.modo === "consolidado" ? "Agregada" : "Composição de vendas"}</td>
                <td className="py-2 pr-3"><SeloQualidade status={p.statusDado as "ficticia"} /></td>
                <td className="py-2 pr-3">{p.ativo ? "Ativa" : "Arquivada"}</td>
                <td className="py-2">
                  <div className="flex flex-wrap justify-end gap-1">
                    {p.ativo ? (
                      <>
                        <Link href={`/inteligencia/dre?projecao=${p.id}#dre`} className={classesBotao("fantasma")} aria-label={`Ver DRE de ${p.codigo}`}>Ver</Link>
                        <Link href={`/inteligencia/dre?editar=${p.id}#cadastro-projecoes`} className={classesBotao("fantasma")} aria-label={`Editar ${p.codigo}`}>Editar</Link>
                        <Link href={`/inteligencia/dre?duplicar=${p.id}#cadastro-projecoes`} className={classesBotao("fantasma")} aria-label={`Duplicar ${p.codigo}`}>Duplicar</Link>
                      </>
                    ) : null}
                    <AcaoConfirmada
                      acao={arquivarProjecao.bind(null, p.id, !p.ativo)}
                      rotulo={p.ativo ? "Arquivar" : "Reativar"}
                      rotuloAcessivel={`${p.ativo ? "Arquivar" : "Reativar"} ${p.codigo}`}
                      icone={p.ativo ? <Archive className="size-4" aria-hidden /> : <ArchiveRestore className="size-4" aria-hidden />}
                      pergunta={`Arquivar ${p.codigo}?`}
                      rotuloConfirmar="Confirmar arquivamento"
                      perigosa={p.ativo}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
