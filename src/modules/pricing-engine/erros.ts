export type CodigoErro =
  | "VALOR_INVALIDO"
  | "CUSTO_INVALIDO"
  | "PERCENTUAL_INVALIDO"
  | "DESPESA_NEGATIVA"
  | "VARIAVEIS_EXCEDEM_100"
  | "SOMA_EXCEDE_100"
  | "DESCONTO_INVALIDO"
  | "MARGEM_MEDIA_NAO_POSITIVA"
  | "BENEFICIO_DUPLICADO"
  | "PRECO_COBRADO_INVALIDO";

export interface ErroCalculo {
  codigo: CodigoErro;
  mensagem: string;
}
