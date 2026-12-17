"use client";

import Link from "next/link";
import { type FormEvent, useActionState, useState } from "react";
import { Botao, classesBotao } from "@/components/ui/botao";
import { AreaTexto, Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { EntradaData } from "@/components/ui/entrada-data";
import { duplicarProjecao, salvarProjecao, type EstadoProjecao } from "@/modules/projecoes/acoes";
import { CAMPOS_AGREGADOS } from "@/modules/projecoes/campos";
import { somarParticipacoes } from "@/modules/projecoes/formulario";

export interface OpcaoProduto {
  id: string;
  rotulo: string;
}
export interface OpcaoCondicao {
  codigo: string;
  nome: string;
}

interface Props {
  modo: "consolidado" | "composicao";
  /** Vazio = nova projeção. */
  id?: string;
  iniciais: Record<string, string>;
  produtos: OpcaoProduto[];
  condicoes: OpcaoCondicao[];
}

const STATUS = [
  { valor: "ficticia", rotulo: "Fictícia (demonstração)" },
  { valor: "estimada", rotulo: "Estimada" },
  { valor: "confirmada", rotulo: "Confirmada" },
  { valor: "pendente", rotulo: "Pendente" },
];

function Mensagem({ id, erro, ajuda }: { id: string; erro?: string; ajuda?: string }) {
  if (erro) return <p id={`${id}-ajuda`} className="mt-1 text-xs text-negativo">{erro}</p>;
  return ajuda ? <p id={`${id}-ajuda`} className="mt-1 text-xs text-suave">{ajuda}</p> : null;
}

function Campo(p: { nome: string; rotulo: string; v: Record<string, string>; e: Record<string, string>; tipo?: string; ajuda?: string; obrigatorio?: boolean; decimal?: boolean }) {
  const id = `proj-${p.nome}`;
  return (
    <div>
      <Rotulo htmlFor={id} obrigatorio={p.obrigatorio}>{p.rotulo}</Rotulo>
      {p.tipo === "date" ? (
        <EntradaData
          id={id}
          name={p.nome}
          defaultValue={p.v[p.nome] ?? ""}
          aria-invalid={p.e[p.nome] ? true : undefined}
          aria-describedby={p.e[p.nome] || p.ajuda ? `${id}-ajuda` : undefined}
        />
      ) : (
      <Entrada
        id={id}
        name={p.nome}
        type={p.tipo ?? "text"}
        defaultValue={p.v[p.nome] ?? ""}
        inputMode={p.decimal ? "decimal" : undefined}
        autoComplete="off"
        aria-invalid={p.e[p.nome] ? true : undefined}
        aria-describedby={p.e[p.nome] || p.ajuda ? `${id}-ajuda` : undefined}
      />
      )}
      <Mensagem id={id} erro={p.e[p.nome]} ajuda={p.ajuda} />
    </div>
  );
}

/** QA-02: participações com soma em tempo real. 0% ou em branco = modalidade não participa. */
function Participacoes({ condicoes, v, e }: { condicoes: OpcaoCondicao[]; v: Record<string, string>; e: Record<string, string> }) {
  const [soma, setSoma] = useState(() => somarParticipacoes(condicoes.map((c) => v[`m_${c.codigo}`] ?? "")));
  const atualizar = (ev: FormEvent<HTMLFieldSetElement>) => {
    const campos = Array.from(ev.currentTarget.querySelectorAll<HTMLInputElement>("input[name^='m_']"));
    setSoma(somarParticipacoes(campos.map((c) => c.value)));
  };
  const br = (x: string) => x.replace("-", "").replace(".", ",");
  let texto: string;
  if (!soma) texto = "Soma atual: há um valor que não pôde ser lido (use vírgula para decimais, ex.: 33,5).";
  else if (soma.completa) texto = "Soma atual: 100%. Pronto para salvar.";
  else if (soma.faltam.startsWith("-")) texto = `Soma atual: ${br(soma.total)}%, passa de 100% em ${br(soma.faltam)} ponto(s).`;
  else texto = `Soma atual: ${br(soma.total)}%, faltam ${br(soma.faltam)} ponto(s) para 100%.`;
  return (
    <fieldset className="mt-4" onInput={atualizar}>
      <legend className="text-sm font-medium">Participação das modalidades de recebimento (%)</legend>
      <p className="text-xs text-suave">A soma precisa ser exatamente 100%. Modalidade que não participa pode ficar em branco ou com 0.</p>
      {e.modalidades ? <p role="alert" className="mt-1 text-xs text-negativo">{e.modalidades}</p> : null}
      <div className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {condicoes.map((c) => (
          <Campo key={c.codigo} nome={`m_${c.codigo}`} rotulo={c.nome} v={v} e={e} decimal />
        ))}
      </div>
      <p aria-live="polite" data-testid="soma-participacoes" className={`mt-2 text-xs font-medium ${soma?.completa ? "text-positivo" : "text-suave"}`}>
        {texto}
      </p>
    </fieldset>
  );
}

export function FormularioProjecao(p: Props) {
  const [estado, enviar, pendente] = useActionState<EstadoProjecao, FormData>(salvarProjecao, {});
  const e = estado.erros ?? {};
  const v = { ...p.iniciais, ...estado.valores };
  const nova = !p.id;
  return (
    <form action={enviar} noValidate aria-label={nova ? "Nova projeção" : "Editar projeção"} className="mt-4 rounded-lg border border-borda bg-fundo/60 p-4">
      <h3 className="text-sm font-semibold">
        {nova ? (p.modo === "consolidado" ? "Nova projeção agregada" : "Nova projeção por composição de vendas") : `Editar projeção ${v.codigo ?? ""}`}
      </h3>
      <p className="mt-1 text-xs text-suave">
        Projeção é planejamento, não venda realizada. {nova ? "Código, mês e modo não mudam depois de criados: para outro mês, duplique o cenário." : "Código, mês e modo não mudam: para outro mês, duplique o cenário."}
      </p>
      <input type="hidden" name="modo" value={p.modo} />
      {p.id ? <input type="hidden" name="id" value={p.id} /> : null}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {nova ? (
          <>
            <Campo nome="codigo" rotulo="Código" v={v} e={e} obrigatorio ajuda="Ex.: CEN-2027-02" />
            <Campo nome="competencia" rotulo="Mês de referência" tipo="month" v={v} e={e} obrigatorio />
          </>
        ) : null}
        <Campo nome="nome" rotulo="Nome do cenário" v={v} e={e} obrigatorio />
      </div>

      {p.modo === "consolidado" ? (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Valores agregados do mês (R$)</legend>
          <p className="text-xs text-suave">Deixe em branco o que não souber e marque a qualidade como Pendente: valor ausente nunca vira zero.</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAMPOS_AGREGADOS.map((c) => (
              <Campo key={c.nome} nome={c.nome} rotulo={`${c.rotulo} (R$)`} v={v} e={e} decimal />
            ))}
          </div>
        </fieldset>
      ) : (
        <>
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Composição prevista de vendas</legend>
            <p className="text-xs text-suave">
              Preencha a quantidade das baterias que entram no cenário. Preço e custo em branco usam os valores vigentes no mês; cada origem aparece no cálculo.
            </p>
            {e.itens ? <p role="alert" className="mt-1 text-xs text-negativo">{e.itens}</p> : null}
            <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-2 relative overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">Quantidades, preços, descontos e custos previstos por bateria</caption>
                <thead>
                  <tr className="border-b border-borda text-left text-xs text-suave">
                    <th scope="col" className="py-2 pr-3 font-medium">Bateria</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Quantidade</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Preço (R$)</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Desconto (%)</th>
                    <th scope="col" className="py-2 font-medium">Custo unitário (R$)</th>
                  </tr>
                </thead>
                <tbody>
                  {p.produtos.map((pr) => (
                    <tr key={pr.id} className="border-b border-borda/60 last:border-0">
                      <th scope="row" className="py-1.5 pr-3 text-left font-normal">{pr.rotulo}</th>
                      {(["q", "p", "d", "c"] as const).map((k) => {
                        const nome = `${k}_${pr.id}`;
                        const rot = { q: "Quantidade", p: "Preço", d: "Desconto", c: "Custo unitário" }[k];
                        return (
                          <td key={k} className="py-1.5 pr-3">
                            <Entrada
                              name={nome}
                              aria-label={`${rot} de ${pr.rotulo}`}
                              defaultValue={v[nome] ?? ""}
                              inputMode="decimal"
                              autoComplete="off"
                              placeholder={k === "q" ? "" : k === "d" ? "0" : "vigente"}
                              aria-invalid={e[nome] ? true : undefined}
                              title={e[nome]}
                              className={e[nome] ? "border-negativo" : undefined}
                            />
                            {e[nome] ? <span className="text-xs text-negativo">{e[nome]}</span> : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </fieldset>
          <Participacoes key={p.condicoes.map((c) => v[`m_${c.codigo}`] ?? "").join("|")} condicoes={p.condicoes} v={v} e={e} />
        </>
      )}

      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Origem e qualidade</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Rotulo htmlFor="proj-status_dado" obrigatorio>Qualidade do dado</Rotulo>
            <Selecao id="proj-status_dado" name="status_dado" defaultValue={v.status_dado ?? "ficticia"} aria-invalid={e.status_dado ? true : undefined} aria-describedby={e.status_dado ? "proj-status_dado-ajuda" : undefined}>
              {STATUS.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
            </Selecao>
            <Mensagem id="proj-status_dado" erro={e.status_dado} />
          </div>
          <Campo nome="origem" rotulo="Origem" v={v} e={e} obrigatorio ajuda="De onde vieram os números." />
          <Campo nome="data_referencia" rotulo="Data de referência" tipo="date" v={v} e={e} obrigatorio />
          <Campo nome="responsavel" rotulo="Responsável" v={v} e={e} obrigatorio />
        </div>
        <div className="mt-3">
          <Rotulo htmlFor="proj-observacoes">Observações e premissas</Rotulo>
          <AreaTexto id="proj-observacoes" name="observacoes" defaultValue={v.observacoes ?? ""} maxLength={1000} />
        </div>
      </fieldset>

      {estado.erro ? (
        <p role="alert" className="mt-4 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">{estado.erro}</p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <Botao type="submit" disabled={pendente}>{pendente ? "Salvando..." : nova ? "Cadastrar projeção" : "Salvar alterações"}</Botao>
        <Link href="/inteligencia/dre#cadastro-projecoes" className={classesBotao("secundario")}>Cancelar</Link>
      </div>
    </form>
  );
}

export function FormularioDuplicacao({ origem, codigo }: { origem: string; codigo: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoProjecao, FormData>(duplicarProjecao, {});
  const v = estado.valores ?? {};
  return (
    <form action={enviar} noValidate aria-label={`Duplicar ${codigo}`} className="mt-4 rounded-lg border border-borda bg-fundo/60 p-4">
      <h3 className="text-sm font-semibold">Duplicar o cenário {codigo}</h3>
      <p className="mt-1 text-xs text-suave">Copia premissas, baterias e modalidades para um novo cenário. A projeção original não muda.</p>
      <input type="hidden" name="origem_id" value={origem} />
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <div>
          <Rotulo htmlFor="dup-codigo" obrigatorio>Código do novo cenário</Rotulo>
          <Entrada id="dup-codigo" name="codigo" defaultValue={v.codigo ?? ""} autoComplete="off" />
        </div>
        <div>
          <Rotulo htmlFor="dup-nome" obrigatorio>Nome do novo cenário</Rotulo>
          <Entrada id="dup-nome" name="nome" defaultValue={v.nome ?? ""} autoComplete="off" />
        </div>
        <div>
          <Rotulo htmlFor="dup-competencia" obrigatorio>Mês de referência</Rotulo>
          <Entrada id="dup-competencia" name="competencia" type="month" defaultValue={v.competencia ?? ""} />
        </div>
      </div>
      {estado.erro ? <p role="alert" className="mt-3 text-sm text-negativo">{estado.erro}</p> : null}
      <div className="mt-4 flex gap-2">
        <Botao type="submit" disabled={pendente}>{pendente ? "Duplicando..." : "Duplicar cenário"}</Botao>
        <Link href="/inteligencia/dre#cadastro-projecoes" className={classesBotao("secundario")}>Cancelar</Link>
      </div>
    </form>
  );
}
