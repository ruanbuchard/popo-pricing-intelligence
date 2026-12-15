/** Campos da projeção agregada (Fase 11, F10-R01). Sem dependências: usado também no navegador. */
export const CAMPOS_AGREGADOS = [
  { nome: "receita_bruta", rotulo: "Receita bruta prevista" },
  { nome: "descontos", rotulo: "Descontos previstos" },
  { nome: "tributos", rotulo: "Tributos sobre vendas" },
  { nome: "cmv", rotulo: "Custo das mercadorias vendidas (CMV)" },
  { nome: "despesas_variaveis", rotulo: "Despesas variáveis" },
  { nome: "taxas_financeiras", rotulo: "Taxas de recebimento" },
  { nome: "despesas_fixas", rotulo: "Despesas fixas" },
] as const;
