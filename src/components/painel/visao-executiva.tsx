import { CalendarRange } from "lucide-react";
import Link from "next/link";
import { Aviso, CartaoIndicador } from "@/components/analise/blocos";
import { dataBR, moeda, percentual } from "@/components/analise/formato";
import { classesBotao } from "@/components/ui/botao";
import { EscolhaProjecao } from "@/components/analise/escolha-projecao";
import type { EscolhaProjecao as EscolhaProjecaoTipo } from "@/modules/analise/painel-navegacao";
import { Card } from "@/components/ui/card";
import type { ProjecaoResumo } from "@/modules/dados/projecoes";
import type { AnaliseDRE } from "@/modules/analise/resultado";
import type { AnaliseRentabilidade } from "@/modules/analise/rentabilidade";
import { leituraMargemSeguranca } from "@/modules/analise/margem-seguranca";

const mes = (data: string) => dataBR(data.slice(0, 7) + "-01").slice(3);

/**
 * UX-2 (6.1): visão executiva de UMA projeção escolhida. Todos os números vêm da DRE
 * gerencial (motor determinístico); o retorno só aparece com capital do mesmo mês e segmento.
 */
export function VisaoExecutiva({
  projecoes,
  analise: a,
  rentabilidade: r,
  situacao,
  hoje,
}: {
  projecoes: ProjecaoResumo[];
  analise: AnaliseDRE | null;
  rentabilidade: AnaliseRentabilidade | null;
  situacao: EscolhaProjecaoTipo["situacao"];
  hoje: string;
}) {
  if (projecoes.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3 p-6">
        <CalendarRange className="size-6 text-suave" aria-hidden />
        <h2 className="text-base font-semibold">Nenhuma projeção de resultado cadastrada</h2>
        <p className="max-w-2xl text-sm text-suave">
          A visão executiva mostra faturamento, margens, ponto de equilíbrio e margem de segurança de uma projeção mensal. Cadastre uma projeção na DRE gerencial para ver estes indicadores. Enquanto isso, a aba Custos e precificação continua disponível.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/inteligencia/dre#cadastro-projecoes" className={classesBotao("primario")}>Cadastrar projeção</Link>
          <Link href="/?aba=custos" className={classesBotao("secundario")}>Ver custos e precificação</Link>
        </div>
      </Card>
    );
  }

  const seletor = (
    <Card className="p-4">
      <EscolhaProjecao projecoes={projecoes} action="/" selecionada={a?.projecao.id} rotuloBotao="Ver projeção" ocultos={{ aba: "executiva" }} id="painel-projecao" />
      <p className="mt-2 text-xs text-suave">Uma projeção por vez: os números não misturam meses, segmentos nem cenários diferentes.</p>
    </Card>
  );

  if (!a) {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        {situacao === "nao_encontrada" ? (
          <Aviso tom="atencao" titulo="Projeção do endereço não encontrada">
            A projeção pedida não existe, foi arquivada ou você não tem acesso a ela. Nenhuma outra foi aberta no lugar: escolha abaixo a competência que deseja analisar.
          </Aviso>
        ) : (
          <Card className="flex flex-col items-start gap-3 p-6">
            <CalendarRange className="size-6 text-suave" aria-hidden />
            <h2 className="text-base font-semibold">Sem projeção para {mes(hoje)}</h2>
            <p className="max-w-2xl text-sm text-suave">
              A visão executiva abre na competência do mês corrente e não escolhe sozinha uma projeção de outro mês. Escolha abaixo outra competência ou cadastre a projeção de {mes(hoje)} na DRE gerencial.
            </p>
            <Link href="/inteligencia/dre#cadastro-projecoes" className={classesBotao("primario")}>Cadastrar projeção</Link>
          </Card>
        )}
        {seletor}
      </div>
    );
  }

  const i = a.dre.indicadores;
  const dre = `/inteligencia/dre?projecao=${a.projecao.id}`;
  const retornoDisponivel = r !== null && r.projecao.id === a.projecao.id && r.retornoOperacional !== null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {seletor}

      <Aviso tom="neutro" titulo={`${a.projecao.nome} · projeção para ${mes(a.projecao.competencia)}: não é resultado realizado`} papel="note">
        Números calculados pela DRE gerencial a partir da projeção cadastrada. Lucro líquido não é apresentado.
      </Aviso>
      {a.dre.erros.length ? <Aviso tom="negativo" titulo="Projeção com dados inválidos">{a.dre.erros.join(" ")}</Aviso> : null}

      <section aria-label="Indicadores da projeção" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <CartaoIndicador titulo="Faturamento projetado" valor={moeda(i.faturamento.valor)} ajuda="Receita bruta menos descontos previstos." qualidade={i.faturamento.qualidade} href={`${dre}#dre`} acao="Ver na DRE" />
        <CartaoIndicador
          titulo="Margem de contribuição"
          valor={moeda(i.margemContribuicao.valor)}
          destaque={`${percentual(i.margemContribuicaoPercentual.valor)} do faturamento`}
          ajuda="Faturamento menos tributos, CMV, despesas variáveis e taxas de recebimento."
          qualidade={i.margemContribuicao.qualidade}
          href={`${dre}#dre`}
          acao="Ver na DRE"
        />
        <CartaoIndicador
          titulo="Resultado operacional projetado"
          valor={moeda(i.resultadoOperacional.valor)}
          ajuda="Margem de contribuição menos despesas fixas do segmento. Não é lucro líquido."
          qualidade={i.resultadoOperacional.qualidade}
          href={`${dre}#dre`}
          acao="Ver na DRE"
        />
        <CartaoIndicador
          titulo="Margem operacional"
          valor={percentual(i.margemOperacional.valor)}
          ajuda="Resultado operacional ÷ faturamento projetado."
          qualidade={i.margemOperacional.qualidade}
          href={`${dre}#dre`}
          acao="Ver na DRE"
        />
        <CartaoIndicador
          titulo="Ponto de equilíbrio mensal"
          valor={moeda(i.pontoEquilibrio.valor)}
          ajuda={i.pontoEquilibrio.motivo ?? "Faturamento em que o resultado operacional é zero, mantida a composição de vendas."}
          qualidade={i.pontoEquilibrio.qualidade}
          href={`${dre}#sensibilidade`}
          acao="Ver sensibilidade"
        />
        <CartaoIndicador
          titulo="Margem de segurança"
          valor={percentual(i.margemSegurancaPercentual.valor)}
          destaque={leituraMargemSeguranca(i.margemSeguranca.valor, i.margemSeguranca.motivo).destaque ?? undefined}
          ajuda={leituraMargemSeguranca(i.margemSeguranca.valor, i.margemSeguranca.motivo).ajuda}
          qualidade={i.margemSegurancaPercentual.qualidade}
          href={`${dre}#sensibilidade`}
          acao="Ver sensibilidade"
        />
      </section>

      {retornoDisponivel ? (
        <section aria-label="Retorno sobre o capital informado" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <CartaoIndicador
            titulo="Retorno operacional sobre o capital (mês)"
            valor={percentual(r.retornoOperacional)}
            destaque={`Capital considerado: ${moeda(r.capitalBase.valor)}`}
            ajuda={`${r.capitalBase.descricao} Mesmo mês e segmento da projeção.`}
            href={`/inteligencia/rentabilidade?projecao=${a.projecao.id}`}
            acao="Ver rentabilidade"
          />
        </section>
      ) : (
        <p className="text-sm text-suave">
          Retorno sobre o capital não exibido: não há capital operacional informado para {mes(a.projecao.competencia)} no segmento de baterias.{" "}
          <Link href={`/inteligencia/rentabilidade?projecao=${a.projecao.id}#capital`} className="text-primaria underline underline-offset-2">Informar capital</Link>
        </p>
      )}
    </div>
  );
}
