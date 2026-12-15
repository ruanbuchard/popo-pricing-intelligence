/**
 * Fase 08: formato obrigatório da resposta do analista (Structured Outputs).
 *
 * O esquema enviado ao modelo segue as restrições do modo estrito: todos os
 * campos obrigatórios, sem propriedades extras e sem limites de tamanho (que
 * são aplicados depois, no servidor). Uma resposta que passa neste esquema está
 * bem formada, mas não é automaticamente correta: ver validacao.ts.
 */
import { z } from "zod";

const refs = z.array(z.string()).describe("Identificadores exatos das evidências do contexto que sustentam o item (campo id).");

export const esquemaResposta = z.object({
  resumoExecutivo: z.string().describe("Resumo executivo em 2 a 4 frases, em português do Brasil."),
  respostaPergunta: z.string().describe("Resposta direta à pergunta do gestor. Se faltar informação, diga o que falta."),
  foraDoContexto: z.boolean().describe("true se a pergunta não puder ser respondida com o contexto financeiro fornecido."),
  fatos: z.array(z.object({ texto: z.string(), evidencias: refs })).describe("Constatações baseadas em resultados simulados do motor."),
  estimativas: z.array(z.object({ texto: z.string(), evidencias: refs })).describe("Constatações que dependem de previsões (rateio, preço-alvo, equilíbrio operacional)."),
  hipoteses: z.array(z.object({ texto: z.string() })).describe("Hipóteses ainda não confirmadas, sem números novos."),
  riscos: z.array(
    z.object({
      titulo: z.string(),
      descricao: z.string(),
      gravidade: z.enum(["alta", "media", "baixa"]),
      produtos: z.array(z.string()).describe("Códigos dos produtos afetados, exatamente como no contexto."),
      evidencias: refs,
    }),
  ),
  oportunidades: z.array(z.object({ titulo: z.string(), descricao: z.string(), evidencias: refs })),
  recomendacoes: z.array(
    z.object({
      prioridade: z.enum(["alta", "media", "baixa"]),
      acao: z.string(),
      justificativa: z.string(),
      evidencias: refs,
      condicoes: z.string().describe("Condições, limitações ou o que verificar antes de agir."),
    }),
  ),
  dadosPendentes: z.array(z.object({ item: z.string(), impacto: z.string() })),
  limitacoes: z.array(z.string()),
});

export type RespostaAnalista = z.infer<typeof esquemaResposta>;

/** Limites aplicados no servidor depois da validação (proteção da interface e do consumo). */
export const LIMITES_RESPOSTA = { texto: 1200, itens: 8 } as const;

export function limitarResposta(r: RespostaAnalista): RespostaAnalista {
  const t = (s: string) => (s.length > LIMITES_RESPOSTA.texto ? `${s.slice(0, LIMITES_RESPOSTA.texto)}…` : s);
  const n = <T,>(a: T[]) => a.slice(0, LIMITES_RESPOSTA.itens);
  return {
    resumoExecutivo: t(r.resumoExecutivo),
    respostaPergunta: t(r.respostaPergunta),
    foraDoContexto: r.foraDoContexto,
    fatos: n(r.fatos).map((x) => ({ texto: t(x.texto), evidencias: n(x.evidencias) })),
    estimativas: n(r.estimativas).map((x) => ({ texto: t(x.texto), evidencias: n(x.evidencias) })),
    hipoteses: n(r.hipoteses).map((x) => ({ texto: t(x.texto) })),
    riscos: n(r.riscos).map((x) => ({ ...x, titulo: t(x.titulo), descricao: t(x.descricao), produtos: n(x.produtos), evidencias: n(x.evidencias) })),
    oportunidades: n(r.oportunidades).map((x) => ({ ...x, titulo: t(x.titulo), descricao: t(x.descricao), evidencias: n(x.evidencias) })),
    recomendacoes: n(r.recomendacoes).map((x) => ({ ...x, acao: t(x.acao), justificativa: t(x.justificativa), condicoes: t(x.condicoes), evidencias: n(x.evidencias) })),
    dadosPendentes: n(r.dadosPendentes).map((x) => ({ item: t(x.item), impacto: t(x.impacto) })),
    limitacoes: n(r.limitacoes).map(t),
  };
}
