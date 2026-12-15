/**
 * Fase 08: validação da resposta do modelo contra o contexto oficial.
 *
 * Uma resposta no formato certo ainda pode citar evidências inexistentes ou
 * trazer números que não vieram do motor. Aqui:
 * - referências desconhecidas são removidas e contadas;
 * - itens que deveriam ter evidência e ficaram sem nenhuma são sinalizados;
 * - valores em reais e percentuais escritos pelo modelo são conferidos com os
 *   valores do contexto (e da pergunta). Os que não aparecem viram aviso.
 * A tela mostra os valores oficiais a partir do contexto, nunca do texto do modelo.
 */
import type { ContextoIA } from "./contexto";
import type { RespostaAnalista } from "./esquema";

export interface ResultadoValidacao {
  resposta: RespostaAnalista;
  referenciasInvalidas: string[];
  produtosInvalidos: string[];
  itensSemEvidencia: number;
  numerosNaoEncontrados: string[];
  avisos: string[];
}

const NUMERO = /R\$\s?-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:\.\d{3})*(?:,\d+)?\s?%/g;

/** "R$ 1.025,22" → "m:1025.22"; "17,65%" → "p:17.65"; "10%" → "p:10.00". */
export function normalizarNumero(s: string): string | null {
  const moeda = s.includes("R$");
  const limpo = s.replace("R$", "").replace("%", "").replace(/\s/g, "").replaceAll(".", "").replace(",", ".");
  const n = Number(limpo);
  if (!Number.isFinite(n)) return null;
  return `${moeda ? "m" : "p"}:${n.toFixed(2)}`;
}

function numerosDe(texto: string): string[] {
  return texto.match(NUMERO) ?? [];
}

export function numerosPermitidos(contexto: ContextoIA, pergunta: string): Set<string> {
  const fontes = [
    ...contexto.evidencias.flatMap((e) => [e.exibicao, e.rotulo]),
    ...contexto.parametros.map((p) => p.valor),
    ...contexto.alertas,
    ...contexto.pendencias,
    ...contexto.limitacoes,
    ...contexto.hipoteses,
    ...contexto.avisos,
    pergunta,
  ];
  const s = new Set<string>();
  for (const f of fontes) for (const n of numerosDe(f)) {
    const k = normalizarNumero(n);
    if (k) s.add(k);
  }
  return s;
}

function textos(r: RespostaAnalista): string[] {
  return [
    r.resumoExecutivo,
    r.respostaPergunta,
    ...r.fatos.map((x) => x.texto),
    ...r.estimativas.map((x) => x.texto),
    ...r.hipoteses.map((x) => x.texto),
    ...r.riscos.flatMap((x) => [x.titulo, x.descricao]),
    ...r.oportunidades.flatMap((x) => [x.titulo, x.descricao]),
    ...r.recomendacoes.flatMap((x) => [x.acao, x.justificativa, x.condicoes]),
    ...r.dadosPendentes.flatMap((x) => [x.item, x.impacto]),
    ...r.limitacoes,
  ];
}

export function validarResposta(r: RespostaAnalista, contexto: ContextoIA, pergunta: string): ResultadoValidacao {
  const ids = new Set(contexto.evidencias.map((e) => e.id));
  const codigos = new Set(contexto.produtos.map((p) => p.codigo));
  const invalidas = new Set<string>();
  const produtosInvalidos = new Set<string>();
  let semEvidencia = 0;

  const filtrar = (lista: string[], exigida: boolean) => {
    const ok = lista.filter((id) => {
      if (ids.has(id)) return true;
      invalidas.add(id);
      return false;
    });
    if (exigida && ok.length === 0) semEvidencia++;
    return [...new Set(ok)];
  };

  const resposta: RespostaAnalista = {
    ...r,
    fatos: r.fatos.map((x) => ({ ...x, evidencias: filtrar(x.evidencias, true) })),
    estimativas: r.estimativas.map((x) => ({ ...x, evidencias: filtrar(x.evidencias, true) })),
    riscos: r.riscos.map((x) => ({
      ...x,
      evidencias: filtrar(x.evidencias, true),
      produtos: x.produtos.filter((c) => {
        if (codigos.has(c)) return true;
        produtosInvalidos.add(c);
        return false;
      }),
    })),
    oportunidades: r.oportunidades.map((x) => ({ ...x, evidencias: filtrar(x.evidencias, false) })),
    recomendacoes: r.recomendacoes.map((x) => ({ ...x, evidencias: filtrar(x.evidencias, true) })),
  };

  const permitidos = numerosPermitidos(contexto, pergunta);
  const naoEncontrados = [...new Set(textos(r).flatMap(numerosDe))].filter((n) => {
    const k = normalizarNumero(n);
    return k !== null && !permitidos.has(k);
  });

  const avisos: string[] = [];
  if (invalidas.size) avisos.push(`${invalidas.size} referência(s) a indicadores inexistentes foram descartadas.`);
  if (produtosInvalidos.size) avisos.push(`Produto(s) citados que não estão no contexto foram descartados: ${[...produtosInvalidos].join(", ")}.`);
  if (semEvidencia) avisos.push(`${semEvidencia} item(ns) ficaram sem evidência oficial associada: leia com cautela.`);
  if (naoEncontrados.length) avisos.push(`Valores citados pela IA que não constam dos resultados oficiais: ${naoEncontrados.join(", ")}. Considere apenas os valores oficiais exibidos nas evidências.`);

  return {
    resposta,
    referenciasInvalidas: [...invalidas],
    produtosInvalidos: [...produtosInvalidos],
    itensSemEvidencia: semEvidencia,
    numerosNaoEncontrados: naoEncontrados,
    avisos,
  };
}
