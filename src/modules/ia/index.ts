/** Fase 08: tipos e constantes do analista que podem ser usados pela interface. */
export type { ContextoIA, Evidencia, Fundamento, TipoContexto } from "./contexto";
export { fundamentosDoContexto } from "./contexto";
export type { ItemNaoValidado, SituacaoFundamento } from "./validacao";
export type { RespostaAnalista } from "./esquema";
export { PERGUNTAS_RAPIDAS, PERGUNTA_PADRAO, TAMANHO_MAXIMO_PERGUNTA } from "./constantes";
export type { ResultadoAnalise, PedidoAnalise, CodigoFalha, MetaAnalise } from "./servico";
