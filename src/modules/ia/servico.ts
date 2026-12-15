/**
 * Fase 08: orquestração de uma análise.
 *
 * Ordem: estado da IA → permissão → entrada → limites → contexto (montado no
 * servidor a partir dos filtros, nunca de números vindos do navegador) →
 * modelo → validação do formato → validação das referências → metadados.
 * Nenhuma etapa grava dados financeiros. Falhas viram mensagens claras; nada
 * é inventado no lugar de uma resposta da OpenAI.
 */
import { createHash } from "node:crypto";
import type { EstadoIA } from "./config";
import type { ContextoIA, TipoContexto } from "./contexto";
import { type RespostaAnalista, esquemaResposta, limitarResposta } from "./esquema";
import { reservar } from "./limites";
import { PERGUNTA_PADRAO, TAMANHO_MAXIMO_PERGUNTA } from "./constantes";
import { PROMPT_VERSAO, montarPedido } from "./prompt";
import { ErroProvedor, type ProvedorIA, type UsoTokens } from "./provedor";
import { type ResultadoValidacao, validarResposta } from "./validacao";
import { z } from "zod";

export const esquemaPedido = z.object({
  tipo: z.enum(["catalogo", "produto", "simulacao", "dre", "rentabilidade", "investimentos"]),
  parametros: z.record(z.string().max(40), z.string().max(80)).refine((o) => Object.keys(o).length <= 10, "Parâmetros demais."),
  pergunta: z.string().trim().max(TAMANHO_MAXIMO_PERGUNTA).optional(),
});
export type PedidoAnalise = z.infer<typeof esquemaPedido>;

export type CodigoFalha =
  | "desativada"
  | "sem_permissao"
  | "entrada_invalida"
  | "em_andamento"
  | "limite_usuario"
  | "limite_global"
  | "contexto_indisponivel"
  | "timeout"
  | "limite_openai"
  | "saldo_esgotado"
  | "indisponivel"
  | "recusa"
  | "incompleta"
  | "resposta_invalida";

export interface MetaAnalise {
  provedor: "openai" | "mock";
  modelo: string;
  promptVersao: string;
  versaoMotor: string;
  duracaoMs: number;
  uso: UsoTokens;
  requestId: string | null;
  geradoEm: string;
}

export type ResultadoAnalise =
  | {
      ok: true;
      tipo: TipoContexto;
      pergunta: string;
      resposta: RespostaAnalista;
      contexto: Pick<ContextoIA, "titulo" | "parametros" | "evidencias" | "produtos" | "avisos" | "hipoteses" | "pendencias" | "alertas">;
      avisosValidacao: string[];
      verificacao: Pick<ResultadoValidacao, "naoValidados" | "situacaoRiscos" | "situacaoRecomendacoes">;
      meta: MetaAnalise;
    }
  | { ok: false; codigo: CodigoFalha; mensagem: string };

const MENSAGENS: Record<CodigoFalha, string> = {
  desativada: "O analista de IA está desativado neste ambiente. O restante do sistema funciona normalmente.",
  sem_permissao: "O analista financeiro é exclusivo para Administrador e Gestor.",
  entrada_invalida: `Pedido inválido. A pergunta pode ter no máximo ${TAMANHO_MAXIMO_PERGUNTA} caracteres.`,
  em_andamento: "Já existe uma análise em andamento. Aguarde a resposta antes de pedir outra.",
  limite_usuario: "Você atingiu o limite de análises por hora.",
  limite_global: "O limite diário de análises da aplicação foi atingido.",
  contexto_indisponivel: "Não foi possível montar os dados financeiros desta análise. Confira os filtros e tente de novo.",
  timeout: "O analista demorou demais para responder. Tente de novo em instantes.",
  limite_openai: "O serviço de IA recusou por excesso de solicitações (erro 429). Tente de novo em alguns minutos.",
  saldo_esgotado: "O orçamento ou saldo da OpenAI deste ambiente foi atingido. Avise o administrador.",
  indisponivel: "O analista de IA está temporariamente indisponível. Os indicadores financeiros continuam disponíveis.",
  recusa: "O modelo recusou esta solicitação. Reformule a pergunta dentro do contexto financeiro.",
  incompleta: "A resposta do analista ficou incompleta. Tente uma pergunta mais específica.",
  resposta_invalida: "A resposta do analista veio fora do formato esperado e foi descartada.",
};

export interface DependenciasAnalise {
  estado: EstadoIA;
  usuario: { id: string; papel: "admin" | "gestor" | "vendedor" } | null;
  carregarContexto: (pedido: PedidoAnalise) => Promise<ContextoIA>;
  provedor: (estado: Extract<EstadoIA, { ativa: true }>) => ProvedorIA;
  registrar?: (evento: Record<string, unknown>) => void;
  agora?: () => number;
}

const falha = (codigo: CodigoFalha, extra?: string): ResultadoAnalise => ({ ok: false, codigo, mensagem: extra ? `${MENSAGENS[codigo]} ${extra}` : MENSAGENS[codigo] });

function registroPadrao(evento: Record<string, unknown>) {
  // Só metadados técnicos: sem pergunta, sem valores financeiros, sem credenciais.
  console.info(JSON.stringify({ evento: "ia.analise", ...evento }));
}

export async function executarAnalise(entrada: unknown, d: DependenciasAnalise): Promise<ResultadoAnalise> {
  const registrar = d.registrar ?? registroPadrao;
  const agora = d.agora ?? Date.now;
  if (!d.estado.ativa) return { ok: false, codigo: "desativada", mensagem: d.estado.motivo };
  if (!d.usuario || (d.usuario.papel !== "admin" && d.usuario.papel !== "gestor")) return falha("sem_permissao");

  const lido = esquemaPedido.safeParse(entrada);
  if (!lido.success) return falha("entrada_invalida");
  const pedido = lido.data;
  const pergunta = pedido.pergunta && pedido.pergunta.length > 0 ? pedido.pergunta : PERGUNTA_PADRAO[pedido.tipo];

  const cfg = d.estado.config;
  const reserva = reservar(d.usuario.id, cfg.limiteUsuarioHora, cfg.limiteGlobalDia, agora());
  if (!reserva.ok) return falha(reserva.motivo, reserva.motivo === "em_andamento" ? undefined : `Tente de novo em cerca de ${reserva.tentarEmMinutos} min.`);

  const inicio = agora();
  const base = { tipo: pedido.tipo, provedor: cfg.provedor, modelo: cfg.modelo, promptVersao: PROMPT_VERSAO, ambiente: cfg.ambiente };
  try {
    let contexto: ContextoIA;
    try {
      contexto = await d.carregarContexto(pedido);
    } catch {
      registrar({ ...base, status: "falha", codigo: "contexto_indisponivel", duracaoMs: agora() - inicio });
      return falha("contexto_indisponivel");
    }

    const provedor = d.provedor(d.estado);
    const identificadorSeguranca = createHash("sha256").update(`popo:${d.usuario.id}`).digest("hex").slice(0, 32);
    let saida;
    try {
      saida = await provedor.gerar({
        pedido: montarPedido(contexto, pergunta),
        modelo: cfg.modelo,
        maxTokensSaida: cfg.maxTokensSaida,
        timeoutMs: cfg.timeoutMs,
        esforco: cfg.esforco,
        identificadorSeguranca,
      });
    } catch (e) {
      const erro = e instanceof ErroProvedor ? e : new ErroProvedor("indisponivel", null, null);
      registrar({ ...base, status: "falha", codigo: erro.falha, http: erro.status, requestId: erro.requestId, duracaoMs: agora() - inicio });
      const codigo: CodigoFalha = erro.falha === "autenticacao" || erro.falha === "requisicao_invalida" ? "indisponivel" : erro.falha;
      return falha(codigo);
    }

    const duracaoMs = agora() - inicio;
    const meta: MetaAnalise = {
      provedor: provedor.nome,
      modelo: saida.modelo,
      promptVersao: PROMPT_VERSAO,
      versaoMotor: contexto.versaoMotor,
      duracaoMs,
      uso: saida.uso,
      requestId: saida.requestId,
      geradoEm: new Date(agora()).toISOString(),
    };
    const tokens = { tokensEntrada: saida.uso.entrada, tokensSaida: saida.uso.saida, tokensRaciocinio: saida.uso.raciocinio };
    if (saida.tipo === "recusa") {
      registrar({ ...base, status: "recusa", requestId: saida.requestId, duracaoMs, ...tokens });
      return falha("recusa");
    }
    if (saida.tipo === "incompleta") {
      registrar({ ...base, status: "incompleta", motivo: saida.motivo, requestId: saida.requestId, duracaoMs, ...tokens });
      return falha("incompleta");
    }

    let json: unknown;
    try {
      json = JSON.parse(saida.texto);
    } catch {
      json = null;
    }
    const formato = esquemaResposta.safeParse(json);
    if (!formato.success) {
      registrar({ ...base, status: "resposta_invalida", requestId: saida.requestId, duracaoMs, ...tokens });
      return falha("resposta_invalida");
    }
    const v = validarResposta(limitarResposta(formato.data), contexto, pergunta);
    registrar({
      ...base,
      modelo: saida.modelo,
      status: "ok",
      requestId: saida.requestId,
      duracaoMs,
      ...tokens,
      referenciasInvalidas: v.referenciasInvalidas.length,
      numerosNaoEncontrados: v.numerosNaoEncontrados.length,
      naoValidados: v.naoValidados.length,
      itensSemEvidencia: v.itensSemEvidencia,
    });
    return {
      ok: true,
      tipo: pedido.tipo,
      pergunta,
      resposta: v.resposta,
      contexto: {
        titulo: contexto.titulo,
        parametros: contexto.parametros,
        evidencias: contexto.evidencias,
        produtos: contexto.produtos,
        avisos: contexto.avisos,
        hipoteses: contexto.hipoteses,
        pendencias: contexto.pendencias,
        alertas: contexto.alertas,
      },
      avisosValidacao: v.avisos,
      verificacao: { naoValidados: v.naoValidados, situacaoRiscos: v.situacaoRiscos, situacaoRecomendacoes: v.situacaoRecomendacoes },
      meta,
    };
  } finally {
    reserva.liberar();
  }
}
