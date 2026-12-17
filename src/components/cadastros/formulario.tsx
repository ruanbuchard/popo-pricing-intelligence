"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Botao, classesBotao } from "@/components/ui/botao";
import { AreaTexto, Entrada, Rotulo, Selecao } from "@/components/ui/campo";
import { EntradaData } from "@/components/ui/entrada-data";
import type { EstadoFormulario } from "@/modules/cadastros/acoes";
import { type Campo, STATUS_QUALIDADE } from "@/modules/cadastros/entidades";

export interface OpcaoRef {
  valor: string;
  rotulo: string;
}

interface Props {
  titulo: string;
  campos: readonly Campo[];
  qualidade: boolean;
  vigencia: "nenhuma" | "inicio" | "inicio_fim" | "encerrar";
  referencias: Record<string, OpcaoRef[]>;
  iniciais: Record<string, string>;
  ocultos?: Record<string, string>;
  acao: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  cancelarHref: string;
  rotuloEnviar: string;
  aviso?: string;
}

function CampoFormulario({ c, valor, erro, refs }: { c: Campo; valor?: string; erro?: string; refs?: OpcaoRef[] }) {
  const id = `campo-${c.nome}`;
  const comum = { id, name: c.nome, defaultValue: valor ?? "", "aria-invalid": erro ? true : undefined, "aria-describedby": erro || c.ajuda ? `${id}-ajuda` : undefined };
  let entrada;
  if (c.tipo === "textoLongo") entrada = <AreaTexto {...comum} maxLength={c.max} />;
  else if (c.tipo === "opcoes" || c.tipo === "referencia") {
    const opcoes = c.tipo === "opcoes" ? (c.opcoes ?? []) : (refs ?? []);
    entrada = (
      <Selecao {...comum}>
        <option value="">{c.obrigatorio ? "Selecione..." : "Nenhum"}</option>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </Selecao>
    );
  } else if (c.tipo === "data") entrada = <EntradaData {...comum} />;
  else if (c.tipo === "inteiro") entrada = <Entrada {...comum} inputMode="numeric" />;
  else if (c.tipo === "moeda" || c.tipo === "percentual" || c.tipo === "decimal")
    entrada = <Entrada {...comum} inputMode="decimal" placeholder={c.tipo === "moeda" ? "0,00" : c.tipo === "percentual" ? "0,00" : ""} autoComplete="off" />;
  else entrada = <Entrada {...comum} maxLength={c.max ?? 20} autoComplete="off" className={c.tipo === "codigo" ? "uppercase" : undefined} />;
  return (
    <div className={c.tipo === "textoLongo" ? "sm:col-span-2" : undefined}>
      <Rotulo htmlFor={id} obrigatorio={c.obrigatorio || c.valorFinanceiro}>
        {c.rotulo}
        {c.tipo === "moeda" ? " (R$)" : ""}
      </Rotulo>
      {entrada}
      {erro ? (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-negativo">
          {erro}
        </p>
      ) : c.ajuda ? (
        <p id={`${id}-ajuda`} className="mt-1 text-xs text-suave">
          {c.ajuda}
        </p>
      ) : null}
    </div>
  );
}

const CAMPOS_QUALIDADE: Campo[] = [
  { nome: "status_dado", rotulo: "Qualidade do dado", tipo: "opcoes", obrigatorio: true, opcoes: STATUS_QUALIDADE, ajuda: "Pendente = sem valor; nunca é tratado como zero." },
  { nome: "origem", rotulo: "Origem", tipo: "texto", obrigatorio: true, max: 200, ajuda: "De onde veio o número (nota, tabela do fornecedor, estimativa...)." },
  { nome: "data_referencia", rotulo: "Data de referência", tipo: "data", obrigatorio: true },
  { nome: "responsavel", rotulo: "Responsável", tipo: "texto", obrigatorio: true, max: 120 },
  { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo", max: 1000 },
];

export function FormularioRegistro(p: Props) {
  const [estado, enviar, pendente] = useActionState(p.acao, {});
  const erros = estado.erros ?? {};
  const valores = { ...p.iniciais, ...estado.valores };
  const campos: Campo[] = p.vigencia === "encerrar" ? [] : [...p.campos];
  if (p.vigencia === "inicio" || p.vigencia === "inicio_fim") campos.push({ nome: "vigencia_inicio", rotulo: "Início da vigência", tipo: "data", obrigatorio: true });
  if (p.vigencia === "inicio_fim") campos.push({ nome: "vigencia_fim", rotulo: "Fim da vigência", tipo: "data", ajuda: "Vazio = sem data para terminar." });
  if (p.vigencia === "encerrar") {
    campos.push({ nome: "vigencia_fim", rotulo: "Último dia de vigência", tipo: "data", obrigatorio: true });
    campos.push({ nome: "observacoes", rotulo: "Motivo do encerramento", tipo: "textoLongo", max: 1000 });
  }
  if (p.qualidade && p.vigencia !== "encerrar") campos.push(...CAMPOS_QUALIDADE);

  return (
    <form action={enviar} className="border-b border-borda bg-fundo/60 px-5 py-4" noValidate>
      <h3 className="mb-3 text-sm font-semibold">{p.titulo}</h3>
      {p.aviso ? <p className="mb-3 text-xs text-suave">{p.aviso}</p> : null}
      {Object.entries(p.ocultos ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {campos.map((c) => (
          <CampoFormulario key={c.nome} c={c} valor={valores[c.nome]} erro={erros[c.nome]} refs={p.referencias[c.nome]} />
        ))}
      </div>
      {estado.erro ? (
        <p role="alert" className="mt-4 rounded-md border border-negativo/20 bg-negativo-claro px-3 py-2 text-sm text-negativo">
          {estado.erro}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Salvando..." : p.rotuloEnviar}
        </Botao>
        <Link href={p.cancelarHref} className={classesBotao("secundario")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
