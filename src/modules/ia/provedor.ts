/**
 * Fase 08: provedores do analista.
 * - OpenAI (Responses API + Structured Outputs), só no servidor, store: false,
 *   sem ferramentas, sem tentativas automáticas (maxRetries: 0) e com timeout.
 * - Simulado (mock): respostas fixas para testes de interface, sempre
 *   identificadas como simuladas. Nunca usado fora de development (config.ts).
 */
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { EsforcoRaciocinio } from "./config";
import { esquemaResposta } from "./esquema";
import type { PedidoModelo } from "./prompt";

export interface ParametrosGeracao {
  pedido: PedidoModelo;
  modelo: string;
  maxTokensSaida: number;
  timeoutMs: number;
  esforco: EsforcoRaciocinio;
  /** Identificador técnico e anônimo do usuário (hash), para abuso. Nunca e-mail. */
  identificadorSeguranca: string;
}

export interface UsoTokens {
  entrada: number | null;
  saida: number | null;
  raciocinio: number | null;
  total: number | null;
}

export type SaidaProvedor =
  | { tipo: "ok"; texto: string; requestId: string | null; respostaId: string | null; modelo: string; uso: UsoTokens }
  | { tipo: "recusa"; texto: string; requestId: string | null; modelo: string; uso: UsoTokens }
  | { tipo: "incompleta"; motivo: string; requestId: string | null; modelo: string; uso: UsoTokens };

export type FalhaProvedor = "timeout" | "limite_openai" | "saldo_esgotado" | "autenticacao" | "indisponivel" | "requisicao_invalida";

export class ErroProvedor extends Error {
  constructor(
    readonly falha: FalhaProvedor,
    readonly status: number | null,
    readonly requestId: string | null,
  ) {
    super(falha);
  }
}

export interface ProvedorIA {
  nome: "openai" | "mock";
  gerar(p: ParametrosGeracao): Promise<SaidaProvedor>;
}

const usoVazio: UsoTokens = { entrada: null, saida: null, raciocinio: null, total: null };

/** Converte erros do SDK em falhas conhecidas, sem copiar mensagens que possam conter dados da conta. */
export function classificarErro(e: unknown): ErroProvedor {
  if (e instanceof ErroProvedor) return e;
  if (e instanceof OpenAI.APIConnectionTimeoutError) return new ErroProvedor("timeout", null, null);
  if (e instanceof OpenAI.APIConnectionError) return new ErroProvedor("indisponivel", null, null);
  if (e instanceof OpenAI.APIError) {
    const requestId = (e as { requestID?: string | null }).requestID ?? null;
    if (e.status === 429) return new ErroProvedor(e.code === "insufficient_quota" ? "saldo_esgotado" : "limite_openai", 429, requestId);
    if (e.status === 401 || e.status === 403) return new ErroProvedor("autenticacao", e.status, requestId);
    if (e.status === 400 || e.status === 404 || e.status === 422) return new ErroProvedor("requisicao_invalida", e.status, requestId);
    return new ErroProvedor("indisponivel", e.status ?? null, requestId);
  }
  if (e instanceof Error && (e.name === "AbortError" || /timed? ?out/i.test(e.message))) return new ErroProvedor("timeout", null, null);
  return new ErroProvedor("indisponivel", null, null);
}

export function provedorOpenAI(chave: string, cliente?: Pick<OpenAI, "responses">): ProvedorIA {
  const openai = cliente ?? new OpenAI({ apiKey: chave, maxRetries: 0 });
  return {
    nome: "openai",
    async gerar(p) {
      try {
        const { data: r, request_id } = await openai.responses
          .create(
            {
              model: p.modelo,
              instructions: p.pedido.instrucoes,
              input: p.pedido.entrada,
              text: { format: zodTextFormat(esquemaResposta, "analise_financeira") },
              max_output_tokens: p.maxTokensSaida,
              reasoning: { effort: p.esforco },
              store: false,
              safety_identifier: p.identificadorSeguranca,
            },
            { timeout: p.timeoutMs, maxRetries: 0 },
          )
          .withResponse();
        const uso: UsoTokens = {
          entrada: r.usage?.input_tokens ?? null,
          saida: r.usage?.output_tokens ?? null,
          raciocinio: r.usage?.output_tokens_details?.reasoning_tokens ?? null,
          total: r.usage?.total_tokens ?? null,
        };
        const modelo = String(r.model ?? p.modelo);
        const recusa = r.output
          .flatMap((o) => (o.type === "message" ? o.content : []))
          .find((c) => c.type === "refusal");
        if (recusa && recusa.type === "refusal") return { tipo: "recusa", texto: recusa.refusal, requestId: request_id, modelo, uso };
        if (r.status === "incomplete") return { tipo: "incompleta", motivo: r.incomplete_details?.reason ?? "desconhecido", requestId: request_id, modelo, uso };
        return { tipo: "ok", texto: r.output_text, requestId: request_id, respostaId: r.id, modelo, uso };
      } catch (e) {
        throw classificarErro(e);
      }
    },
  };
}

/** Resposta simulada e determinística, usada só em testes de interface (development). */
export function provedorSimulado(): ProvedorIA {
  return {
    nome: "mock",
    async gerar(p) {
      await new Promise((r) => setTimeout(r, 300));
      const dados = /<CONTEXTO_FINANCEIRO>\n([\s\S]*)\n<\/CONTEXTO_FINANCEIRO>/.exec(p.pedido.entrada)?.[1] ?? "{}";
      const ctx = JSON.parse(dados) as { evidencias?: Array<{ id: string; valor: string }>; produtos?: Array<{ codigo: string }>; fundamentos?: Array<{ id: string; tipo: string; texto: string }> };
      const evid = ctx.evidencias ?? [];
      const prim = evid.slice(0, 2).map((e) => e.id);
      // Fase 09: exercita na interface a recomendação condicionada a hipótese e a afirmação não validada.
      const hipotese = (ctx.fundamentos ?? []).find((f) => f.tipo === "hipotese");
      const resposta = {
        resumoExecutivo: "RESPOSTA SIMULADA (mock de testes, não gerada pela OpenAI). Este texto existe só para testar a interface.",
        respostaPergunta: "Resposta simulada para testes de interface. Nenhum modelo de IA foi consultado.",
        foraDoContexto: false,
        fatos: [
          ...(prim.length ? [{ texto: `Valor oficial de referência: ${evid[0]!.valor}.`, evidencias: [prim[0]!] }] : []),
          { texto: "Afirmação simulada sem evidência, para testar a verificação automática.", evidencias: [] },
        ],
        estimativas: [],
        hipoteses: [{ texto: "Hipótese simulada para teste de interface." }],
        riscos: [{ titulo: "Risco simulado", descricao: "Item de teste da interface.", gravidade: "alta", produtos: (ctx.produtos ?? []).slice(0, 1).map((x) => x.codigo), evidencias: prim }],
        oportunidades: [],
        recomendacoes: [
          { prioridade: "alta", acao: "Ação simulada de teste.", justificativa: "Teste da interface.", evidencias: prim, condicoes: "Resposta simulada." },
          ...(hipotese
            ? [{ prioridade: "media", acao: "Ação simulada apoiada em hipótese.", justificativa: "Teste da interface.", evidencias: [hipotese.id], condicoes: "Confirmar a hipótese." }]
            : []),
        ],
        dadosPendentes: (ctx.fundamentos ?? []).filter((f) => f.tipo === "pendencia").slice(0, 2).map((x) => ({ item: x.texto, impacto: "Indicadores ficam pendentes." })),
        limitacoes: ["Resposta simulada (mock): não use para decisões."],
      };
      return { tipo: "ok", texto: JSON.stringify(resposta), requestId: "mock", respostaId: "mock", modelo: "mock", uso: usoVazio };
    },
  };
}
