"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Botao, classesBotao } from "@/components/ui/botao";
import { AreaTexto, Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { EntradaData } from "@/components/ui/entrada-data";
import { salvarCapital, salvarInvestimento, type EstadoForm } from "@/modules/rentabilidade/acoes";
import { CAMPOS_CAPITAL, CATEGORIAS, MOMENTOS } from "@/modules/rentabilidade/campos";

const STATUS = [
  { valor: "ficticia", rotulo: "Fictícia (demonstração)" },
  { valor: "estimada", rotulo: "Estimada" },
  { valor: "confirmada", rotulo: "Confirmada" },
  { valor: "pendente", rotulo: "Pendente" },
];

type V = Record<string, string>;

function Campo(p: { prefixo: string; nome: string; rotulo: string; v: V; e: V; tipo?: string; ajuda?: string; obrigatorio?: boolean; decimal?: boolean }) {
  const id = `${p.prefixo}-${p.nome}`;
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
      {p.e[p.nome] ? (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-negativo">{p.e[p.nome]}</p>
      ) : p.ajuda ? (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-suave">{p.ajuda}</p>
      ) : null}
    </div>
  );
}

function Opcoes(p: { prefixo: string; nome: string; rotulo: string; v: V; e: V; opcoes: Record<string, string>; padrao?: string }) {
  const id = `${p.prefixo}-${p.nome}`;
  return (
    <div>
      <Rotulo htmlFor={id} obrigatorio>{p.rotulo}</Rotulo>
      <Selecao id={id} name={p.nome} defaultValue={p.v[p.nome] ?? p.padrao ?? ""} aria-invalid={p.e[p.nome] ? true : undefined}>
        {Object.entries(p.opcoes).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
      </Selecao>
      {p.e[p.nome] ? <p className="mt-1 text-xs text-negativo">{p.e[p.nome]}</p> : null}
    </div>
  );
}

function Qualidade({ prefixo, v, e }: { prefixo: string; v: V; e: V }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium">Origem e qualidade</legend>
      <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Opcoes prefixo={prefixo} nome="status_dado" rotulo="Qualidade do dado" v={v} e={e} opcoes={Object.fromEntries(STATUS.map((s) => [s.valor, s.rotulo]))} padrao="ficticia" />
        <Campo prefixo={prefixo} nome="origem" rotulo="Origem" v={v} e={e} obrigatorio ajuda="De onde vieram os números." />
        <Campo prefixo={prefixo} nome="data_referencia" rotulo="Data de referência" tipo="date" v={v} e={e} obrigatorio />
        <Campo prefixo={prefixo} nome="responsavel" rotulo="Responsável" v={v} e={e} obrigatorio />
      </div>
    </fieldset>
  );
}

function Rodape({ erro, pendente, rotulo, cancelar }: { erro?: string; pendente: boolean; rotulo: string; cancelar: string }) {
  return (
    <>
      {erro ? <p role="alert" className="mt-4 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">{erro}</p> : null}
      <div className="mt-4 flex gap-2">
        <Botao type="submit" disabled={pendente}>{pendente ? "Salvando..." : rotulo}</Botao>
        <Link href={cancelar} className={classesBotao("secundario")}>Cancelar</Link>
      </div>
    </>
  );
}

export function FormularioCapital(p: { modo: "consolidado" | "detalhado"; id?: string; projecao?: string; iniciais: V; cancelar: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoForm, FormData>(salvarCapital, {});
  const e = estado.erros ?? {};
  const v = { ...p.iniciais, ...estado.valores };
  const nova = !p.id;
  const pre = "cap";
  return (
    <form action={enviar} noValidate aria-label={nova ? "Novo capital operacional" : "Editar capital operacional"} className="mt-4 rounded-lg border border-borda bg-fundo/60 p-4">
      <h3 className="text-sm font-semibold">{nova ? (p.modo === "detalhado" ? "Novo capital operacional (por componente)" : "Novo capital operacional (valor consolidado)") : "Editar capital operacional"}</h3>
      <p className="mt-1 text-xs text-suave">
        Capital operacional líquido = ativos operacionais − passivos operacionais. Não é capital social, patrimônio líquido nem capital investido. Não inclua dívidas financeiras como passivo operacional.
      </p>
      <input type="hidden" name="modo" value={p.modo} />
      {p.id ? <input type="hidden" name="id" value={p.id} /> : null}
      {p.projecao ? <input type="hidden" name="projecao" value={p.projecao} /> : null}
      {nova ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo prefixo={pre} nome="competencia" rotulo="Mês de referência" tipo="month" v={v} e={e} obrigatorio />
          <Opcoes prefixo={pre} nome="momento" rotulo="Posição" v={v} e={e} opcoes={MOMENTOS} padrao="referencia" />
        </div>
      ) : null}
      {p.modo === "consolidado" ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo prefixo={pre} nome="capital_consolidado" rotulo="Capital operacional informado (R$)" v={v} e={e} decimal ajuda="Use quando não houver composição detalhada." />
        </div>
      ) : (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Componentes (R$)</legend>
          <p className="text-xs text-suave">Use 0 quando o item não se aplica. Deixe em branco só o que não souber, com qualidade Pendente.</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS_CAPITAL.map((c) => (
              <Campo key={c.coluna} prefixo={pre} nome={c.coluna} rotulo={`${c.tipo === "passivo" ? "(−) " : ""}${c.rotulo} (R$)`} v={v} e={e} decimal />
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-4">
        <Campo prefixo={pre} nome="criterio_avaliacao" rotulo="Critério de avaliação" v={v} e={e} obrigatorio ajuda="Ex.: estoque ao custo médio; equipamentos pelo valor líquido." />
      </div>
      <Qualidade prefixo={pre} v={v} e={e} />
      <div className="mt-3">
        <Rotulo htmlFor="cap-observacoes">Observações</Rotulo>
        <AreaTexto id="cap-observacoes" name="observacoes" defaultValue={v.observacoes ?? ""} maxLength={1000} />
      </div>
      <Rodape erro={estado.erro} pendente={pendente} rotulo={nova ? "Registrar capital" : "Salvar alterações"} cancelar={p.cancelar} />
    </form>
  );
}

export function FormularioInvestimento(p: { modoFluxo: "constante" | "variavel"; id?: string; iniciais: V; periodos: number; cancelar: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoForm, FormData>(salvarInvestimento, {});
  const e = estado.erros ?? {};
  const v = { ...p.iniciais, ...estado.valores };
  const nova = !p.id;
  const pre = "inv";
  return (
    <form action={enviar} noValidate aria-label={nova ? "Novo investimento" : "Editar investimento"} className="mt-4 rounded-lg border border-borda bg-fundo/60 p-4">
      <h3 className="text-sm font-semibold">{nova ? `Novo investimento (fluxo ${p.modoFluxo === "constante" ? "constante" : "variável por período"})` : `Editar investimento ${v.codigo ?? ""}`}</h3>
      <p className="mt-1 text-xs text-suave">
        Informe fluxos de caixa incrementais atribuídos ao projeto (benefício − custos adicionais), não o faturamento da empresa nem o resultado da DRE. Projeção, não resultado realizado.
      </p>
      <input type="hidden" name="modo_fluxo" value={p.modoFluxo} />
      {p.id ? <input type="hidden" name="id" value={p.id} /> : null}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {nova ? <Campo prefixo={pre} nome="codigo" rotulo="Código" v={v} e={e} obrigatorio ajuda="Ex.: INV-VITRINE" /> : null}
        <Campo prefixo={pre} nome="nome" rotulo="Nome do investimento" v={v} e={e} obrigatorio />
        <Opcoes prefixo={pre} nome="categoria" rotulo="Categoria" v={v} e={e} opcoes={CATEGORIAS} padrao="marketing" />
      </div>
      <div className="mt-3">
        <Rotulo htmlFor="inv-descricao">Descrição</Rotulo>
        <AreaTexto id="inv-descricao" name="descricao" defaultValue={v.descricao ?? ""} maxLength={1000} />
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Investimento e horizonte</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo prefixo={pre} nome="investimento_inicial" rotulo="Investimento inicial (R$)" v={v} e={e} decimal obrigatorio />
          <Campo prefixo={pre} nome="capital_giro_adicional" rotulo="Capital de giro adicional (R$)" v={v} e={e} decimal ajuda="Desembolso no início, somado ao investimento." />
          <Campo prefixo={pre} nome="valor_residual" rotulo="Valor residual (R$)" v={v} e={e} decimal ajuda="Recebido no fim do último período." />
          <Campo prefixo={pre} nome="data_inicio" rotulo="Data de início" tipo="date" v={v} e={e} obrigatorio />
          <Campo prefixo={pre} nome="horizonte" rotulo="Horizonte (períodos)" v={v} e={e} obrigatorio ajuda={p.modoFluxo === "variavel" ? `Preencha os ${p.periodos} períodos abaixo.` : undefined} />
          <Opcoes prefixo={pre} nome="periodicidade" rotulo="Periodicidade dos fluxos" v={v} e={e} opcoes={{ mensal: "Mensal", anual: "Anual" }} padrao="mensal" />
          <Campo prefixo={pre} nome="tma" rotulo="Taxa mínima de atratividade (%)" v={v} e={e} decimal ajuda="Em branco = VPL não calculado. A taxa nunca é presumida." />
          <Opcoes prefixo={pre} nome="tma_periodicidade" rotulo="Periodicidade da taxa" v={v} e={e} opcoes={{ mensal: "Ao mês", anual: "Ao ano" }} padrao="mensal" />
        </div>
      </fieldset>
      {p.modoFluxo === "constante" ? (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Fluxo constante por período (R$)</legend>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <Campo prefixo={pre} nome="beneficio_constante" rotulo="Benefício econômico incremental (R$)" v={v} e={e} decimal />
            <Campo prefixo={pre} nome="custo_constante" rotulo="Custos incrementais (R$)" v={v} e={e} decimal />
          </div>
        </fieldset>
      ) : (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Fluxos por período (R$, no fim de cada período)</legend>
          <div tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal" className="mt-2 relative overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <caption className="sr-only">Benefícios e custos incrementais por período</caption>
              <thead>
                <tr className="border-b border-borda text-left text-xs text-suave">
                  <th scope="col" className="py-2 pr-3 font-medium">Período</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Benefício (R$)</th>
                  <th scope="col" className="py-2 font-medium">Custos incrementais (R$)</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: p.periodos }, (_, i) => i + 1).map((n) => (
                  <tr key={n} className="border-b border-borda/60 last:border-0">
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal">{n}</th>
                    {(["b", "c"] as const).map((k) => (
                      <td key={k} className="py-1.5 pr-3">
                        <Entrada name={`${k}_${n}`} aria-label={`${k === "b" ? "Benefício" : "Custos"} do período ${n}`} defaultValue={v[`${k}_${n}`] ?? ""} inputMode="decimal" autoComplete="off" aria-invalid={e[`${k}_${n}`] ? true : undefined} />
                        {e[`${k}_${n}`] ? <span className="text-xs text-negativo">{e[`${k}_${n}`]}</span> : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </fieldset>
      )}
      <div className="mt-3">
        <Rotulo htmlFor="inv-premissas">Premissas</Rotulo>
        <AreaTexto id="inv-premissas" name="premissas" defaultValue={v.premissas ?? ""} maxLength={2000} />
      </div>
      <Qualidade prefixo={pre} v={v} e={e} />
      <Rodape erro={estado.erro} pendente={pendente} rotulo={nova ? "Cadastrar investimento" : "Salvar alterações"} cancelar={p.cancelar} />
    </form>
  );
}
