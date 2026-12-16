import { COLUNA_EXEMPLO, LIMITES, MODELOS } from "./modelos";
import { gerarPlanilha, type AbaGerada } from "./xlsx";

export const VERSAO_MODELO = "2026-12-16-r2";

const TIPO: Record<string, string> = {
  codigo: "Código (MAIÚSCULAS, números, - ou _)",
  texto: "Texto",
  moeda: "Reais (R$), vírgula para decimais",
  percentual: "Percentual (5,5 = 5,5%)",
  decimal: "Número",
  inteiro: "Número inteiro",
  data: "Data DD/MM/AAAA",
  opcao: "Uma das opções",
  simnao: "sim ou não",
  qualidade: "confirmada, estimada, ficticia ou pendente",
};

/** Modelo único com uma aba por cadastro. Sem macros e sem fórmulas. */
export function gerarModeloImportacao(): Uint8Array {
  const instrucoes: AbaGerada = {
    nome: "Instruções",
    larguras: [110],
    estilos: [3],
    linhas: [
      [`Popô Pricing Intelligence: modelo de coleta e importação (versão ${VERSAO_MODELO})`],
      ["1. Cada aba corresponde a um cadastro. A primeira linha (cabeçalho) não pode ser alterada."],
      [`2. A segunda linha é um EXEMPLO FICTÍCIO e é ignorada na importação porque a coluna "${COLUNA_EXEMPLO}" está preenchida. Nas suas linhas, deixe essa coluna vazia.`],
      ["3. Campos obrigatórios estão indicados na aba Campos. Campo vazio continua vazio: o sistema nunca o transforma em zero."],
      ["4. Valores em reais com vírgula para decimais (ex.: 1.234,56). Datas no formato DD/MM/AAAA."],
      ["4a. Percentuais: digite em pontos percentuais, com ou sem o símbolo: 5,5 ou 5,5% significam 5,5%. Uma célula formatada como Porcentagem mostrando 5,50% também é aceita. Um número comum entre 0 e 1 (ex.: 0,055) é recusado por ser ambíguo; para 0,99%, digite 0,99 nas células do modelo (já estão como texto) ou 0,99%."],
      ["5. Informe a qualidade de cada dado (confirmada, estimada, ficticia ou pendente), a origem (documento), a data do documento e o responsável. Um dado importado não vira confirmado sozinho."],
      ["6. Não use fórmulas nem macros: o sistema recusa células com fórmula. Digite os valores."],
      ["7. Compras de fornecedores são pagas por boleto: não inclua juros, tarifas ou encargos que não existam."],
      ["8. Considere só o segmento de baterias. Despesas compartilhadas com outras atividades só entram com critério de alocação aprovado pelo proprietário."],
      [`9. Limites: arquivo .xlsx de até ${LIMITES.bytes / 1024 / 1024} MB e até ${LIMITES.linhas} linhas por aba. Importe uma aba por vez em Administração > Importação.`],
      ["10. A importação mostra uma prévia e só grava depois da sua confirmação. Registros já cadastrados nunca são sobrescritos e vigências não são encerradas automaticamente."],
      ["11. Abas marcadas como (coleta) servem para organizar o levantamento; nesta versão, esses dados são cadastrados nas telas do sistema."],
      [""],
      ["Abas deste arquivo:"],
      ...MODELOS.map((m) => [`• ${m.aba}${m.importavel ? "" : " (coleta)"}: ${m.descricao} Registro identificado por: ${m.chave}.`]),
    ],
  };
  const campos: AbaGerada = {
    nome: "Campos",
    congelarCabecalho: true,
    larguras: [24, 32, 13, 34, 60, 20],
    estilos: [1],
    linhas: [
      ["Aba", "Coluna", "Obrigatório", "Formato e unidade", "Como preencher", "Exemplo fictício"],
      ...MODELOS.flatMap((m) =>
        m.colunas.map((c) => [m.aba, c.rotulo, c.obrigatorio ? "Sim" : "Não", c.opcoes ? `Uma das opções: ${c.opcoes.join(", ")}` : TIPO[c.tipo]!, c.ajuda, c.exemplo]),
      ),
    ],
  };
  const abas: AbaGerada[] = MODELOS.map((m) => ({
    nome: m.aba,
    congelarCabecalho: true,
    larguras: [16, ...m.colunas.map((c) => Math.min(40, Math.max(14, c.rotulo.length + 4)))],
    estilos: [1, 2],
    linhas: [
      [COLUNA_EXEMPLO, ...m.colunas.map((c) => `${c.rotulo}${c.obrigatorio ? " *" : ""}`)],
      ["EXEMPLO FICTÍCIO", ...m.colunas.map((c) => c.exemplo)],
    ],
  }));
  return gerarPlanilha([instrucoes, campos, ...abas]);
}
