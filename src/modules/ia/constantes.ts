/** Fase 08: constantes do analista seguras para o navegador (sem dependências de servidor). */

export const TAMANHO_MAXIMO_PERGUNTA = 500;

/** Pergunta padrão de cada tipo de análise (botões das telas). */
export const PERGUNTA_PADRAO = {
  catalogo: "Analise a situação financeira do meu catálogo com os filtros atuais.",
  produto: "Analise a precificação deste produto e diga o que devo priorizar.",
  simulacao: "Interprete esta simulação de desconto e modalidade de recebimento.",
  dre: "Interprete esta DRE gerencial projetada e diga o que mais compromete o resultado.",
} as const;

export const PERGUNTAS_RAPIDAS = [
  "Analise a situação financeira do meu catálogo.",
  "Quais produtos exigem maior atenção?",
  "Quais preços estão abaixo da meta?",
  "Qual é o impacto dos descontos?",
  "Como as taxas de recebimento afetam a rentabilidade?",
  "Quais os riscos de utilizar o custo de aquisição em vez do custo de reposição?",
  "Quais informações financeiras ainda preciso levantar?",
  "Quais ações devo priorizar?",
] as const;

/** Fase 10: perguntas rápidas sobre a DRE gerencial projetada. */
export const PERGUNTAS_RAPIDAS_DRE = [
  "Qual é o principal componente que compromete meu resultado?",
  "Quanto preciso faturar para cobrir minhas despesas?",
  "Qual seria o impacto de uma queda de 10% no faturamento?",
  "Como um aumento dos custos afetaria minha margem?",
  "Quais despesas deveriam ser investigadas?",
  "Quais informações ainda preciso levantar?",
] as const;
