import Link from "next/link";
import { Download } from "lucide-react";
import { AcessoRestrito, CabecalhoPagina } from "@/components/app/pagina";
import { AvisoFicticio } from "@/components/app/aviso-ficticio";
import { Aviso, Nota } from "@/components/analise/blocos";
import { Botao, classesBotao } from "@/components/ui/botao";
import { Card, CabecalhoCard } from "@/components/ui/card";
import { Selo } from "@/components/ui/selo";
import { exigirUsuario, podeVerFinanceiro } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { carregarImportacao, listarImportacoes } from "@/modules/dados/importacao";
import { cancelarImportacao } from "@/modules/importacao/acoes";
import { MODELOS, MODELOS_IMPORTAVEIS, LIMITES } from "@/modules/importacao/modelos";
import { FormularioArquivo, FormularioConfirmacao } from "./formularios";

type Busca = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const um = (x: string | string[] | undefined) => (Array.isArray(x) ? x[0] : x);
const SITUACAO = { validada: { rotulo: "Prévia (não gravada)", tom: "ambar" }, confirmada: { rotulo: "Gravada", tom: "verde" }, cancelada: { rotulo: "Cancelada", tom: "neutro" } } as const;
const ACAO = { novo: { rotulo: "Novo", tom: "azul" }, existente: { rotulo: "Já existe", tom: "neutro" }, erro: { rotulo: "Erro", tom: "vermelho" }, exemplo: { rotulo: "Exemplo", tom: "neutro" } } as const;
const titulo = (id: string) => MODELOS.find((m) => m.id === id)?.titulo ?? id;
const dataHora = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—");

export async function PaginaImportacao({ searchParams }: { searchParams: Promise<Busca> }) {
  const usuario = await exigirUsuario();
  if (!podeVerFinanceiro(usuario.papel)) return <AcessoRestrito />;
  const busca = await searchParams;
  const id = um(busca.importacao);
  const client = await createSupabaseServerClient();
  const [lista, atual] = await Promise.all([listarImportacoes(client), id && UUID.test(id) ? carregarImportacao(client, id) : Promise.resolve(null)]);
  const avisos = atual?.status === "validada" ? (atual.resultado?.avisos ?? []) : [];

  return (
    <>
      <CabecalhoPagina
        grupo="Administração"
        titulo="Importação"
        descricao="Importação controlada de cadastros a partir do modelo Excel: o sistema valida, mostra a prévia e só grava depois da sua confirmação. Registros existentes nunca são sobrescritos."
      />
      <div className="mb-4"><AvisoFicticio /></div>

      <Card className="mb-6">
        <CabecalhoCard titulo="Modelo de coleta" descricao="Um arquivo .xlsx com instruções, a descrição de cada campo e uma aba por cadastro. Sem macros e sem fórmulas; a segunda linha de cada aba é um exemplo fictício." />
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <a href="/administracao/importacao/modelo" className={classesBotao("secundario")} download>
            <Download className="size-4" aria-hidden /> Baixar modelo Excel
          </a>
          <span className="text-xs text-suave">Importáveis nesta versão: {MODELOS_IMPORTAVEIS.map((m) => m.aba).join(", ")}. As demais abas servem para a coleta.</span>
        </div>
      </Card>

      <Card className="mb-6">
        <CabecalhoCard titulo="Validar um arquivo" descricao={`Uma aba por vez. Limites: ${LIMITES.bytes / 1024 / 1024} MB e ${LIMITES.linhas} linhas. O mesmo arquivo não é importado duas vezes para o mesmo modelo.`} />
        <div className="px-5 py-4">
          <FormularioArquivo modelos={MODELOS_IMPORTAVEIS.map((m) => ({ id: m.id, titulo: m.titulo, aba: m.aba }))} inicial={atual?.modelo} />
        </div>
      </Card>

      {atual ? (
        <section id="previa" aria-label="Prévia da importação" className="mb-6 scroll-mt-20">
          <Card>
            <CabecalhoCard titulo={`${titulo(atual.modelo)}: ${atual.nome_arquivo}`} descricao={`Processado em ${dataHora(atual.processado_em)}. Arquivo SHA-256 ${atual.hash_arquivo.slice(0, 12)}…`} />
            <div className="px-5 py-4">
            <div className="mb-4 flex flex-wrap gap-2">
              <Selo tom={SITUACAO[atual.status].tom}>{SITUACAO[atual.status].rotulo}</Selo>
              <Selo>{atual.total_linhas} linhas de dados</Selo>
              <Selo tom="azul">{atual.novos} novos</Selo>
              <Selo>{atual.existentes} já existentes</Selo>
              <Selo tom={atual.erros ? "vermelho" : "verde"}>{atual.erros} com erro</Selo>
            </div>
            {avisos.map((a) => <div key={a} className="mb-2"><Aviso tom="atencao" titulo={a} papel="note" /></div>)}

            {atual.status === "confirmada" && atual.resultado ? (
              <div className="mb-4">
                <Aviso tom="positivo" titulo={`Importação gravada em ${dataHora(atual.confirmado_em)}: ${atual.resultado.gravados} registro(s) novo(s).`} papel="status">
                  {atual.resultado.jaExistiam ? `${atual.resultado.jaExistiam} registro(s) foram criados por outra pessoa entre a prévia e a confirmação e não foram alterados. ` : ""}
                  Registros existentes na prévia: {atual.resultado.existentesNaPrevia}, nenhum alterado. Cada registro gravado guarda o identificador desta importação e aparece na Auditoria.
                </Aviso>
              </div>
            ) : null}
            {atual.status === "validada" && atual.erros > 0 ? (
              <div className="mb-4"><Aviso tom="negativo" titulo="Há linhas com erro: nada pode ser gravado." papel="status">Corrija o arquivo e valide de novo. A importação não grava parte do arquivo.</Aviso></div>
            ) : null}
            {atual.status === "validada" && atual.erros === 0 && atual.novos === 0 ? (
              <div className="mb-4"><Aviso tom="neutro" titulo="Nenhum registro novo: todos já estão cadastrados." papel="status" /></div>
            ) : null}

            <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">Resultado da validação por linha</caption>
                <thead>
                  <tr className="border-b border-borda text-left text-xs text-suave">
                    <th scope="col" className="py-2 pr-3 font-medium">Linha</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Situação</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Registro</th>
                    <th scope="col" className="py-2 font-medium">Observações</th>
                  </tr>
                </thead>
                <tbody>
                  {atual.linhas.map((l) => (
                    <tr key={l.linha} className={cn("border-b border-borda/60 last:border-0", l.acao === "erro" && "bg-negativo-claro/40")}>
                      <td className="py-2 pr-3 tabular-nums">{l.linha}</td>
                      <td className="py-2 pr-3"><Selo tom={ACAO[l.acao].tom}>{ACAO[l.acao].rotulo}</Selo></td>
                      <td className="py-2 pr-3 font-medium">{l.chave || "—"}{l.dados.vigencia_inicio ? <span className="text-xs text-suave"> · desde {l.dados.vigencia_inicio.split("-").reverse().join("/")}</span> : null}</td>
                      <td className="py-2 text-xs">{l.mensagens.length ? l.mensagens.join(" ") : "Pronto para gravar."}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {atual.status === "validada" && atual.erros === 0 && atual.novos > 0 ? (
              <div className="mt-4 rounded-md border border-borda bg-fundo/60 p-4">
                <FormularioConfirmacao id={atual.id} novos={atual.novos} />
              </div>
            ) : null}
            {atual.status === "validada" ? (
              <form action={cancelarImportacao} className="mt-3">
                <input type="hidden" name="id" value={atual.id} />
                <Botao type="submit" variante="fantasma">Descartar prévia</Botao>
              </form>
            ) : null}
            <div className="mt-4 flex flex-col gap-1">
              <Nota>Dados importados mantêm a qualidade informada no arquivo: um dado importado não vira confirmado sozinho.</Nota>
              <Nota>A gravação é uma única transação: se o banco recusar uma linha, nada é gravado.</Nota>
            </div>
            </div>
          </Card>
        </section>
      ) : null}

      <Card>
        <CabecalhoCard titulo="Importações recentes" descricao="Últimas 20 prévias e importações." />
        {lista.length === 0 ? (
          <div className="px-5 py-4">
            <p className="text-sm font-medium text-texto">Nenhuma importação ainda.</p>
            <p className="mt-1 text-sm text-suave">Baixe o modelo Excel acima, preencha uma aba e valide o arquivo para ver a prévia antes de gravar.</p>
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="relative overflow-x-auto px-5 py-3">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Importações recentes</caption>
              <thead>
                <tr className="border-b border-borda text-left text-xs text-suave">
                  <th scope="col" className="py-2 pr-3 font-medium">Quando</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Modelo</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Arquivo</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Situação</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Novos</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Erros</th>
                  <th scope="col" className="py-2 font-medium"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((i) => (
                  <tr key={i.id} className="border-b border-borda/60 last:border-0">
                    <td className="py-2 pr-3">{dataHora(i.processado_em)}</td>
                    <td className="py-2 pr-3">{titulo(i.modelo)}</td>
                    <td className="py-2 pr-3">{i.nome_arquivo}</td>
                    <td className="py-2 pr-3"><Selo tom={SITUACAO[i.status].tom}>{SITUACAO[i.status].rotulo}</Selo></td>
                    <td className="py-2 pr-3 text-right tabular-nums">{i.status === "confirmada" ? (i.resultado?.gravados ?? i.novos) : i.novos}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{i.erros}</td>
                    <td className="py-2 text-right"><Link href={`/administracao/importacao?importacao=${i.id}#previa`} className={classesBotao("fantasma")}>Ver</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
