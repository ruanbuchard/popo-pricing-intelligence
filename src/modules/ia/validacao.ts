/**
 * Fases 08 e 09: validação da resposta do modelo contra o contexto oficial.
 *
 * Uma resposta no formato certo ainda pode citar evidências inexistentes,
 * afirmar algo sem base ou trazer números que não vieram do motor. Aqui:
 * - referências desconhecidas e produtos fora do contexto são descartados;
 * - fatos e estimativas sem nenhum indicador oficial deixam de ser exibidos
 *   como constatações e vão para "Afirmações não validadas";
 * - riscos e recomendações recebem uma situação: fundamentados em indicadores,
 *   condicionados a hipóteses/pendências/alertas, ou sem fundamento identificado;
 * - cada número de um item precisa vir das evidências citadas pelo próprio item
 *   (ou dos parâmetros da análise e da pergunta). Estar em algum lugar do
 *   contexto não basta. Número sem respaldo é retirado do texto;
 * - em análises do catálogo, um item que fala de um produto precisa citar uma
 *   evidência desse produto (relação produto, indicador e valor).
 * A tela mostra os valores oficiais a partir do contexto, nunca do texto do modelo.
 * Isto reduz, mas não elimina, o risco de alucinação ou de prompt injection.
 */
import { type ContextoIA, type Fundamento, fundamentosDoContexto } from "./contexto";
import type { RespostaAnalista } from "./esquema";

export type SituacaoFundamento = "indicadores" | "condicional" | "sem_fundamento";

export interface ItemNaoValidado {
  secao: "fato" | "estimativa";
  texto: string;
  motivo: string;
}

export interface ResultadoValidacao {
  resposta: RespostaAnalista;
  referenciasInvalidas: string[];
  produtosInvalidos: string[];
  itensSemEvidencia: number;
  numerosNaoEncontrados: string[];
  naoValidados: ItemNaoValidado[];
  situacaoRiscos: SituacaoFundamento[];
  situacaoRecomendacoes: SituacaoFundamento[];
  avisos: string[];
}

export const MARCA_VALOR_REMOVIDO = "[valor não confirmado]";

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

function conjunto(textos: string[]): Set<string> {
  const s = new Set<string>();
  for (const f of textos) for (const n of numerosDe(f)) {
    const k = normalizarNumero(n);
    if (k) s.add(k);
  }
  return s;
}

/** Números aceitos em textos livres (resumo, resposta, limitações): qualquer valor oficial do contexto. */
export function numerosPermitidos(contexto: ContextoIA, pergunta: string): Set<string> {
  return conjunto([
    ...contexto.evidencias.flatMap((e) => [e.exibicao, e.rotulo]),
    ...contexto.parametros.map((p) => p.valor),
    ...contexto.alertas,
    ...contexto.pendencias,
    ...contexto.limitacoes,
    ...contexto.hipoteses,
    ...contexto.avisos,
    pergunta,
  ]);
}

export function validarResposta(r: RespostaAnalista, contexto: ContextoIA, pergunta: string): ResultadoValidacao {
  const indicadores = new Map(contexto.evidencias.map((e) => [e.id, e]));
  const fundamentos = new Map<string, Fundamento>(fundamentosDoContexto(contexto).map((f) => [f.id, f]));
  const codigos = new Set(contexto.produtos.map((p) => p.codigo));
  const invalidas = new Set<string>();
  const produtosInvalidos = new Set<string>();
  const naoEncontrados = new Set<string>();
  const avisosRelacao = new Set<string>();
  let semEvidencia = 0;

  // Números dos parâmetros e da pergunta valem para qualquer item (ex.: "desconto de 10%" pedido pelo gestor).
  const base = [...contexto.parametros.map((p) => p.valor), pergunta];
  const globais = numerosPermitidos(contexto, pergunta);

  const refsValidas = (lista: string[]) =>
    [...new Set(lista)].filter((id) => {
      if (indicadores.has(id) || fundamentos.has(id)) return true;
      invalidas.add(id);
      return false;
    });

  /** Retira do texto os números que não estão no conjunto permitido. */
  const limpar = (texto: string, permitidos: Set<string>) =>
    texto.replace(NUMERO, (n) => {
      const k = normalizarNumero(n);
      if (k === null || permitidos.has(k)) return n;
      naoEncontrados.add(n);
      return MARCA_VALOR_REMOVIDO;
    });

  const permitidosDoItem = (refs: string[]) =>
    conjunto([
      ...base,
      ...refs.flatMap((id) => {
        const e = indicadores.get(id);
        if (e) return [e.exibicao, e.rotulo];
        return [fundamentos.get(id)!.texto];
      }),
    ]);

  /** Em análises do catálogo, produtos citados no texto precisam de evidência do próprio produto. */
  const produtosSemEvidencia = (textos: string[], refs: string[]) => {
    if (contexto.tipo !== "catalogo") return [];
    const texto = textos.join(" ");
    return [...codigos].filter(
      (c) =>
        new RegExp(`(^|[^A-Z0-9-])${c.replace(/[-]/g, "\\-")}([^0-9]|$)`).test(texto) &&
        !refs.some((id) => id.startsWith(`produto.${c}.`) || (fundamentos.get(id)?.texto.includes(c) ?? false)),
    );
  };

  const naoValidados: ItemNaoValidado[] = [];
  const constatacoes = (secao: "fato" | "estimativa", itens: RespostaAnalista["fatos"]) =>
    itens.flatMap((x) => {
      const refs = refsValidas(x.evidencias);
      const comIndicador = refs.some((id) => indicadores.has(id));
      if (!comIndicador) {
        semEvidencia++;
        naoValidados.push({ secao, texto: limpar(x.texto, globais), motivo: "sem indicador oficial do motor associado" });
        return [];
      }
      const faltam = produtosSemEvidencia([x.texto], refs);
      if (faltam.length) {
        naoValidados.push({ secao, texto: limpar(x.texto, globais), motivo: `cita ${faltam.join(", ")} sem indicador desse produto` });
        return [];
      }
      return [{ texto: limpar(x.texto, permitidosDoItem(refs)), evidencias: refs }];
    });

  const situacao = (refs: string[], textos: string[], rotulo: string): SituacaoFundamento => {
    const faltam = produtosSemEvidencia(textos, refs);
    if (faltam.length) avisosRelacao.add(`${rotulo} cita ${faltam.join(", ")} sem indicador desse produto.`);
    if (refs.some((id) => indicadores.has(id)) && !faltam.length) return "indicadores";
    if (refs.length) return "condicional";
    semEvidencia++;
    return "sem_fundamento";
  };

  const situacaoRiscos: SituacaoFundamento[] = [];
  const riscos = r.riscos.map((x) => {
    const refs = refsValidas(x.evidencias);
    situacaoRiscos.push(situacao(refs, [x.titulo, x.descricao], `O risco "${x.titulo}"`));
    const p = permitidosDoItem(refs);
    return {
      ...x,
      titulo: limpar(x.titulo, p),
      descricao: limpar(x.descricao, p),
      evidencias: refs,
      produtos: x.produtos.filter((c) => {
        if (codigos.has(c)) return true;
        produtosInvalidos.add(c);
        return false;
      }),
    };
  });

  const situacaoRecomendacoes: SituacaoFundamento[] = [];
  const recomendacoes = r.recomendacoes.map((x) => {
    const refs = refsValidas(x.evidencias);
    situacaoRecomendacoes.push(situacao(refs, [x.acao, x.justificativa], `A recomendação "${x.acao}"`));
    const p = permitidosDoItem(refs);
    return { ...x, acao: limpar(x.acao, p), justificativa: limpar(x.justificativa, p), condicoes: limpar(x.condicoes, p), evidencias: refs };
  });

  const oportunidades = r.oportunidades.map((x) => {
    const refs = refsValidas(x.evidencias);
    const p = refs.length ? permitidosDoItem(refs) : globais;
    return { ...x, titulo: limpar(x.titulo, p), descricao: limpar(x.descricao, p), evidencias: refs };
  });

  const fatos = constatacoes("fato", r.fatos);
  const estimativas = constatacoes("estimativa", r.estimativas);

  const resposta: RespostaAnalista = {
    ...r,
    resumoExecutivo: limpar(r.resumoExecutivo, globais),
    respostaPergunta: limpar(r.respostaPergunta, globais),
    fatos,
    estimativas,
    hipoteses: r.hipoteses.map((x) => ({ texto: limpar(x.texto, globais) })),
    riscos,
    oportunidades,
    recomendacoes,
    dadosPendentes: r.dadosPendentes.map((x) => ({ item: limpar(x.item, globais), impacto: limpar(x.impacto, globais) })),
    limitacoes: r.limitacoes.map((x) => limpar(x, globais)),
  };

  const semFundamento = situacaoRiscos.filter((s) => s === "sem_fundamento").length + situacaoRecomendacoes.filter((s) => s === "sem_fundamento").length;
  const avisos: string[] = [];
  if (invalidas.size) avisos.push(`${invalidas.size} referência(s) a indicadores inexistentes foram descartadas.`);
  if (produtosInvalidos.size) avisos.push(`Produto(s) citados que não estão no contexto foram descartados: ${[...produtosInvalidos].join(", ")}.`);
  if (naoValidados.length)
    avisos.push(`${naoValidados.length} afirmação(ões) sem evidência oficial adequada foram retiradas das constatações e aparecem em "Afirmações não validadas".`);
  if (semFundamento) avisos.push(`${semFundamento} risco(s) ou recomendação(ões) sem fundamento identificado no contexto: leia com cautela.`);
  avisos.push(...avisosRelacao);
  if (naoEncontrados.size)
    avisos.push(`Valores escritos pela IA sem respaldo nas evidências do item foram retirados do texto: ${[...naoEncontrados].join(", ")}. Considere apenas os valores oficiais exibidos nas evidências.`);

  return {
    resposta,
    referenciasInvalidas: [...invalidas],
    produtosInvalidos: [...produtosInvalidos],
    itensSemEvidencia: semEvidencia,
    numerosNaoEncontrados: [...naoEncontrados],
    naoValidados,
    situacaoRiscos,
    situacaoRecomendacoes,
    avisos,
  };
}
