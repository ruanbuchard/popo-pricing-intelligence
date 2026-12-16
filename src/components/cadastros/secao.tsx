import { AcaoConfirmada } from "@/components/ui/acao-confirmada";
import { Ban, CalendarX, Pencil, Plus, RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { classesBotao } from "@/components/ui/botao";
import { CabecalhoCard, Card } from "@/components/ui/card";
import { Selo, SeloQualidade } from "@/components/ui/selo";
import type { UsuarioAtual } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { alternarAtivo, criarRegistro, editarRegistro, encerrarVigencia } from "@/modules/cadastros/acoes";
import { type Campo, type ChaveEntidade, ENTIDADES, temVigencia } from "@/modules/cadastros/entidades";
import { dataBR, decimalBR, moedaBR, paraEntradaBR, percentualBR, situacaoVigencia } from "@/modules/cadastros/formatar";
import { type Linha, buscarPorId, listar, opcoesDeReferencia } from "@/modules/cadastros/leitura";
import { FormularioRegistro, type OpcaoRef } from "./formulario";

export interface ParametrosPagina {
  q?: string;
  acao?: string;
  ent?: string;
  id?: string;
}

function textoCelula(c: Campo, valor: unknown, refs: Map<string, string>): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  switch (c.tipo) {
    case "moeda":
      return moedaBR(String(valor), c.casas ?? 2);
    case "percentual":
      return percentualBR(String(valor));
    case "decimal":
      return decimalBR(String(valor), c.casas ?? 1);
    case "referencia":
      return refs.get(String(valor)) ?? "—";
    case "opcoes":
      return c.opcoes?.find((o) => o.valor === String(valor))?.rotulo ?? String(valor);
    case "data":
      return dataBR(String(valor));
    default:
      return String(valor);
  }
}

function paraFormulario(c: Campo, valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  if (c.tipo === "moeda" || c.tipo === "decimal") return paraEntradaBR(String(valor), false);
  if (c.tipo === "percentual") return paraEntradaBR(String(valor), true);
  return String(valor);
}

const TONS_VIGENCIA = { vigente: "verde", encerrada: "neutro", futura: "azul" } as const;
const ROTULOS_VIGENCIA = { vigente: "Vigente", encerrada: "Encerrada", futura: "Futura" } as const;

export async function SecaoCadastro({
  chave, caminho, params, hoje, usuario,
}: { chave: ChaveEntidade; caminho: string; params: ParametrosPagina; hoje: string; usuario: UsuarioAtual }) {
  const e = ENTIDADES[chave];
  const supabase = await createSupabaseServerClient();
  const camposRef = e.campos.filter((c) => c.tipo === "referencia");
  const [linhas, ...listasRef] = await Promise.all([
    listar(supabase, chave),
    ...camposRef.map((c) => opcoesDeReferencia(supabase, c.referencia!.entidade)),
  ]);
  const rotulosRef = new Map<string, string>();
  const refsFormulario: Record<string, OpcaoRef[]> = {};
  camposRef.forEach((c, i) => {
    const lista = listasRef[i] ?? [];
    for (const o of lista) rotulosRef.set(o.valor, o.rotulo);
    refsFormulario[c.nome] = lista.filter((o) => o.ativo || !c.referencia!.somenteAtivos);
  });

  const q = (params.q ?? "").trim().toLowerCase();
  const colunas = e.campos.filter((c) => c.listar);
  const visiveis = q
    ? linhas.filter((l) => colunas.some((c) => textoCelula(c, l[c.nome], rotulosRef).toLowerCase().includes(q)))
    : linhas;

  const ativo = params.ent === chave ? params.acao : undefined;
  const alvo = ativo && params.id ? await buscarPorId(supabase, chave, params.id) : null;
  const fechar = `${caminho}${params.q ? `?q=${encodeURIComponent(params.q)}` : ""}#${chave}`;
  const iniciaisNovo: Record<string, string> = e.qualidade
    ? { status_dado: "ficticia", responsavel: usuario.nome, data_referencia: hoje, vigencia_inicio: hoje }
    : {};
  if (chave === "despesas_fixas") iniciaisNovo.eh_financeira = "false";
  if (chave === "condicoes_pagamento") iniciaisNovo.parcelas = "1";

  let formulario = null;
  if (ativo === "novo") {
    formulario = (
      <FormularioRegistro
        titulo={`Novo ${e.singular}`}
        campos={e.campos}
        qualidade={e.qualidade}
        vigencia={e.modo === "vigencia" ? "inicio_fim" : e.modo === "historico" ? "inicio" : "nenhuma"}
        referencias={refsFormulario}
        iniciais={iniciaisNovo}
        acao={criarRegistro.bind(null, chave, caminho)}
        cancelarHref={fechar}
        rotuloEnviar="Registrar"
        aviso={e.modo === "cadastro" ? undefined : "Valores financeiros não são editados depois de gravados: para mudar, encerre a vigência e registre um novo valor."}
      />
    );
  } else if (alvo && ativo === "editar" && e.modo === "cadastro") {
    const editaveis = e.campos.filter((c) => c.editavel);
    formulario = (
      <FormularioRegistro
        titulo={`Editar ${e.singular}`}
        campos={editaveis}
        qualidade={false}
        vigencia="nenhuma"
        referencias={refsFormulario}
        iniciais={Object.fromEntries(editaveis.map((c) => [c.nome, paraFormulario(c, alvo[c.nome])]))}
        acao={editarRegistro.bind(null, chave, caminho, alvo.id)}
        cancelarHref={fechar}
        rotuloEnviar="Salvar alterações"
        aviso={`Código ${String(alvo.codigo)}: a identificação não muda depois de criada.`}
      />
    );
  } else if (alvo && ativo === "encerrar" && e.modo === "vigencia") {
    formulario = (
      <FormularioRegistro
        titulo={`Encerrar vigência de ${e.singular}`}
        campos={[]}
        qualidade={false}
        vigencia="encerrar"
        referencias={{}}
        iniciais={{ vigencia_fim: hoje }}
        acao={encerrarVigencia.bind(null, chave, caminho, alvo.id)}
        cancelarHref={fechar}
        rotuloEnviar="Encerrar vigência"
        aviso={`Vigente desde ${dataBR(String(alvo.vigencia_inicio))}. O valor continua no histórico e na auditoria.`}
      />
    );
  } else if (alvo && ativo === "corrigir" && e.modo === "historico") {
    formulario = (
      <FormularioRegistro
        titulo={`Corrigir ${e.singular}`}
        campos={e.campos}
        qualidade
        vigencia="inicio"
        referencias={refsFormulario}
        iniciais={{
          ...iniciaisNovo,
          produto_id: String(alvo.produto_id ?? ""),
          fornecedor_id: String(alvo.fornecedor_id ?? ""),
          vigencia_inicio: String(alvo.vigencia_inicio),
        }}
        ocultos={{ corrige_id: alvo.id }}
        acao={criarRegistro.bind(null, chave, caminho)}
        cancelarHref={fechar}
        rotuloEnviar="Registrar correção"
        aviso="A correção é um registro novo que aponta o anterior. O valor original continua no histórico."
      />
    );
  }

  const corrigidos = new Set(linhas.map((l) => l.corrige_id).filter(Boolean) as string[]);

  return (
    <Card id={chave} className="scroll-mt-20 overflow-hidden">
      <CabecalhoCard
        id={`titulo-${chave}`}
        titulo={e.titulo}
        descricao={e.descricao}
        acoes={
          <Link href={`${caminho}?acao=novo&ent=${chave}#${chave}`} className={classesBotao("primario", "sm")}>
            <Plus className="size-3.5" aria-hidden />
            Novo
          </Link>
        }
      />
      {formulario}
      {visiveis.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-suave">
          {q ? "Nenhum registro encontrado para a pesquisa." : `Nenhum ${e.singular} cadastrado ainda.`}
        </p>
      ) : (
        <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
          <table className="w-full text-sm" aria-labelledby={`titulo-${chave}`}>
            <thead className="bg-fundo text-left text-xs text-suave">
              <tr>
                {colunas.map((c) => (
                  <th key={c.nome} scope="col" className={`px-4 py-2 font-medium ${["moeda", "percentual", "decimal"].includes(c.tipo) ? "text-right" : ""}`}>
                    {c.rotulo.replace(" (%)", "")}
                  </th>
                ))}
                {e.qualidade ? <th scope="col" className="px-4 py-2 font-medium">Qualidade</th> : null}
                {temVigencia(e) ? <th scope="col" className="px-4 py-2 font-medium">Vigência</th> : null}
                {e.modo === "cadastro" ? <th scope="col" className="px-4 py-2 font-medium">Situação</th> : null}
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borda">
              {visiveis.map((l: Linha) => {
                const sit = e.modo === "vigencia" ? situacaoVigencia(String(l.vigencia_inicio), (l.vigencia_fim as string | null) ?? null, hoje) : null;
                const substituido = e.modo === "historico" && corrigidos.has(l.id);
                return (
                  <tr key={l.id} className={substituido || l.ativo === false || sit === "encerrada" ? "text-suave" : undefined}>
                    {colunas.map((c) => (
                      <td key={c.nome} className={`px-4 py-2.5 ${["moeda", "percentual", "decimal"].includes(c.tipo) ? "text-right tabular-nums whitespace-nowrap" : ""} ${c.tipo === "codigo" ? "font-mono text-xs whitespace-nowrap" : ""}`}>
                        {textoCelula(c, l[c.nome], rotulosRef)}
                      </td>
                    ))}
                    {e.qualidade ? (
                      <td className="px-4 py-2.5" title={`Origem: ${String(l.origem ?? "")} · Responsável: ${String(l.responsavel ?? "")} · Referência: ${dataBR(l.data_referencia as string)}`}>
                        <SeloQualidade status={String(l.status_dado)} />
                      </td>
                    ) : null}
                    {temVigencia(e) ? (
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="tabular-nums">
                          {dataBR(String(l.vigencia_inicio))}
                          {e.modo === "vigencia" ? ` → ${l.vigencia_fim ? dataBR(String(l.vigencia_fim)) : "em aberto"}` : ""}
                        </span>
                        {sit ? (
                          <span className="ml-2">
                            <Selo tom={TONS_VIGENCIA[sit]}>{ROTULOS_VIGENCIA[sit]}</Selo>
                          </span>
                        ) : null}
                        {substituido ? (
                          <span className="ml-2">
                            <Selo>Corrigido</Selo>
                          </span>
                        ) : l.corrige_id ? (
                          <span className="ml-2">
                            <Selo tom="azul">Correção</Selo>
                          </span>
                        ) : null}
                      </td>
                    ) : null}
                    {e.modo === "cadastro" ? (
                      <td className="px-4 py-2.5">{l.ativo === false ? <Selo>Inativo</Selo> : <Selo tom="verde">Ativo</Selo>}</td>
                    ) : null}
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      <div className="flex justify-end gap-1">
                        {e.modo === "cadastro" ? (
                          <>
                            <Link href={`${caminho}?acao=editar&ent=${chave}&id=${l.id}#${chave}`} className={classesBotao("fantasma", "sm")} aria-label={`Editar ${String(l.codigo)}`}>
                              <Pencil className="size-3.5" aria-hidden />
                              Editar
                            </Link>
                            <AcaoConfirmada
                              acao={alternarAtivo.bind(null, chave, caminho, l.id, l.ativo === false)}
                              rotulo={l.ativo === false ? "Reativar" : "Inativar"}
                              rotuloAcessivel={`${l.ativo === false ? "Reativar" : "Inativar"} ${String(l.codigo)}`}
                              icone={l.ativo === false ? <RotateCcw className="size-3.5" aria-hidden /> : <Ban className="size-3.5" aria-hidden />}
                              pergunta={`Inativar ${String(l.codigo)}?`}
                              rotuloConfirmar="Confirmar inativação"
                              perigosa={l.ativo !== false}
                            />
                          </>
                        ) : null}
                        {e.modo === "vigencia" && sit !== "encerrada" ? (
                          <Link href={`${caminho}?acao=encerrar&ent=${chave}&id=${l.id}#${chave}`} className={classesBotao("fantasma", "sm")}>
                            <CalendarX className="size-3.5" aria-hidden />
                            Encerrar vigência
                          </Link>
                        ) : null}
                        {e.modo === "historico" && !substituido ? (
                          <Link href={`${caminho}?acao=corrigir&ent=${chave}&id=${l.id}#${chave}`} className={classesBotao("fantasma", "sm")}>
                            <Undo2 className="size-3.5" aria-hidden />
                            Corrigir
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-borda px-5 py-2 text-xs text-suave">
        {visiveis.length} de {linhas.length} registro(s)
      </p>
    </Card>
  );
}
