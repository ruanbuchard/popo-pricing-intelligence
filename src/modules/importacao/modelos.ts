/**
 * Fase 12.1: modelos de planilha. Uma única definição serve para gerar o arquivo
 * Excel e para validar o que volta: o que não está aqui não é lido.
 * Todos os exemplos são fictícios.
 */

export type TipoColuna = "codigo" | "texto" | "moeda" | "percentual" | "decimal" | "inteiro" | "data" | "opcao" | "simnao" | "qualidade";

export interface Coluna {
  chave: string;
  rotulo: string;
  tipo: TipoColuna;
  obrigatorio: boolean;
  ajuda: string;
  exemplo: string;
  /** Tamanho máximo de texto (texto e código). */
  max?: number;
  /** Para "opcao": valores aceitos. */
  opcoes?: readonly string[];
  /** Permite zero em valores numéricos (padrão: só positivos). */
  aceitaZero?: boolean;
  /** Casas decimais aceitas (padrão: 4 para valores, 4 para percentuais). */
  casas?: number;
}

export type ModeloImportavel =
  | "fornecedores"
  | "produtos"
  | "custos_aquisicao"
  | "custos_reposicao"
  | "precos_tabela"
  | "despesas_fixas"
  | "despesas_variaveis"
  | "despesas_variaveis_unitarias"
  | "tributos_venda";

export interface Modelo {
  id: ModeloImportavel | "condicoes_pagamento" | "projecoes" | "composicao_vendas" | "capital_operacional" | "investimentos";
  aba: string;
  titulo: string;
  descricao: string;
  /** Importável pela central nesta fase; os demais são só para coleta. */
  importavel: boolean;
  /** Como o sistema reconhece um registro que já existe. */
  chave: string;
  colunas: readonly Coluna[];
}

export const COLUNA_EXEMPLO = "Linha de exemplo (deixe vazio)";

const ORIGEM: readonly Coluna[] = [
  { chave: "status_dado", rotulo: "Qualidade do dado", tipo: "qualidade", obrigatorio: true, ajuda: "confirmada, estimada, ficticia ou pendente. Pendente fica sem valor; um dado importado não vira confirmado sozinho.", exemplo: "ficticia" },
  { chave: "origem", rotulo: "Origem", tipo: "texto", obrigatorio: true, max: 200, ajuda: "Documento ou fonte do número (ex.: nota fiscal 123, tabela do fornecedor de 01/2027).", exemplo: "Exemplo fictício" },
  { chave: "data_referencia", rotulo: "Data do documento", tipo: "data", obrigatorio: true, ajuda: "Data do documento ou da informação (DD/MM/AAAA).", exemplo: "01/01/2027" },
  { chave: "responsavel", rotulo: "Responsável", tipo: "texto", obrigatorio: true, max: 120, ajuda: "Quem levantou a informação.", exemplo: "Gestor (exemplo)" },
  { chave: "observacoes", rotulo: "Observações", tipo: "texto", obrigatorio: false, max: 500, ajuda: "Opcional.", exemplo: "" },
];

const VIGENCIA: readonly Coluna[] = [
  { chave: "vigencia_inicio", rotulo: "Início da vigência", tipo: "data", obrigatorio: true, ajuda: "Primeiro dia em que o valor vale (DD/MM/AAAA).", exemplo: "01/01/2027" },
  { chave: "vigencia_fim", rotulo: "Fim da vigência", tipo: "data", obrigatorio: false, ajuda: "Último dia em que vale. Vazio = vale até novo registro.", exemplo: "" },
];

const PRODUTO: Coluna = { chave: "produto_codigo", rotulo: "Código da bateria", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "Código já cadastrado em Baterias.", exemplo: "EX-60" };
const FORNECEDOR_OPC: Coluna = { chave: "fornecedor_codigo", rotulo: "Código do fornecedor", tipo: "codigo", obrigatorio: false, max: 20, ajuda: "Código já cadastrado em Fornecedores. Opcional.", exemplo: "EX-FORN" };

export const MODELOS: readonly Modelo[] = [
  {
    id: "fornecedores", aba: "Fornecedores", titulo: "Fornecedores", importavel: true, chave: "Código",
    descricao: "Cadastro de fornecedores de baterias.",
    colunas: [
      { chave: "codigo", rotulo: "Código", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "Letras maiúsculas, números, - ou _ (2 a 20).", exemplo: "EX-FORN" },
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 120, ajuda: "Razão social ou nome usado.", exemplo: "Fornecedor Exemplo Ltda." },
      { chave: "contato", rotulo: "Contato", tipo: "texto", obrigatorio: false, max: 200, ajuda: "Opcional. Não informe dados pessoais desnecessários.", exemplo: "" },
      { chave: "observacoes", rotulo: "Observações", tipo: "texto", obrigatorio: false, max: 500, ajuda: "Opcional.", exemplo: "" },
    ],
  },
  {
    id: "produtos", aba: "Baterias", titulo: "Baterias (produtos)", importavel: true, chave: "Código",
    descricao: "Cadastro das baterias. O preço vai na aba Preços de tabela.",
    colunas: [
      { chave: "codigo", rotulo: "Código", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "Código interno (2 a 20 caracteres).", exemplo: "EX-60" },
      { chave: "marca", rotulo: "Marca", tipo: "texto", obrigatorio: true, max: 60, ajuda: "", exemplo: "Marca Exemplo" },
      { chave: "modelo", rotulo: "Modelo", tipo: "texto", obrigatorio: true, max: 80, ajuda: "", exemplo: "60Ah" },
      { chave: "descricao", rotulo: "Descrição", tipo: "texto", obrigatorio: false, max: 300, ajuda: "Opcional.", exemplo: "" },
      { chave: "categoria", rotulo: "Categoria", tipo: "opcao", obrigatorio: true, opcoes: ["automotiva", "motocicleta", "pesada", "estacionaria"], ajuda: "automotiva, motocicleta, pesada ou estacionaria.", exemplo: "automotiva" },
      { chave: "capacidade_ah", rotulo: "Capacidade (Ah)", tipo: "decimal", obrigatorio: true, casas: 1, ajuda: "Número maior que zero, até 1 casa decimal.", exemplo: "60" },
      { chave: "tecnologia", rotulo: "Tecnologia", tipo: "opcao", obrigatorio: false, opcoes: ["chumbo_acido", "efb", "agm", "litio"], ajuda: "chumbo_acido, efb, agm ou litio. Opcional.", exemplo: "chumbo_acido" },
      FORNECEDOR_OPC,
    ],
  },
  {
    id: "custos_aquisicao", aba: "Custos de aquisição", titulo: "Custos de aquisição", importavel: true, chave: "Código da bateria + início da vigência",
    descricao: "Custo efetivo de compra por bateria. Compras por boleto: não inclua juros, tarifas ou encargos que não existam. Detalhamento opcional; com ele, o custo precisa ser igual à soma.",
    colunas: [
      PRODUTO,
      FORNECEDOR_OPC,
      { chave: "vigencia_inicio", rotulo: "Início da vigência", tipo: "data", obrigatorio: true, ajuda: "A partir de quando o custo vale (DD/MM/AAAA).", exemplo: "01/01/2027" },
      { chave: "custo_unitario", rotulo: "Custo unitário (R$)", tipo: "moeda", obrigatorio: false, ajuda: "Custo efetivo por unidade. Vazio só com qualidade pendente.", exemplo: "355,00" },
      { chave: "valor_mercadoria", rotulo: "Valor da mercadoria (R$)", tipo: "moeda", obrigatorio: false, ajuda: "Opcional. Obrigatório se informar qualquer componente abaixo.", exemplo: "350,00" },
      { chave: "frete", rotulo: "Frete (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional.", exemplo: "8,00" },
      { chave: "seguro", rotulo: "Seguro (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional.", exemplo: "5,00" },
      { chave: "tributos_nao_recuperaveis", rotulo: "Tributos não recuperáveis (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional. Só o que não volta como crédito.", exemplo: "2,00" },
      { chave: "outras_despesas_aquisicao", rotulo: "Outras despesas da compra (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional.", exemplo: "" },
      { chave: "desconto_fornecedor", rotulo: "Desconto do fornecedor (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional. Valor positivo; o sistema subtrai.", exemplo: "10,00" },
      { chave: "bonificacao", rotulo: "Bonificação (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional. Tratamento a validar com a contabilidade (H-10).", exemplo: "" },
      { chave: "creditos_recuperaveis", rotulo: "Créditos recuperáveis (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Opcional. Não presuma regime tributário.", exemplo: "" },
      ...ORIGEM,
    ],
  },
  {
    id: "custos_reposicao", aba: "Custos de reposição", titulo: "Custos de reposição", importavel: true, chave: "Código da bateria + início da vigência",
    descricao: "Quanto custaria comprar a bateria hoje.",
    colunas: [
      PRODUTO,
      FORNECEDOR_OPC,
      { chave: "vigencia_inicio", rotulo: "Início da vigência", tipo: "data", obrigatorio: true, ajuda: "DD/MM/AAAA.", exemplo: "01/01/2027" },
      { chave: "custo_unitario", rotulo: "Custo unitário (R$)", tipo: "moeda", obrigatorio: false, ajuda: "Vazio só com qualidade pendente.", exemplo: "370,00" },
      ...ORIGEM,
    ],
  },
  {
    id: "precos_tabela", aba: "Preços de tabela", titulo: "Preços de tabela", importavel: true, chave: "Código da bateria + vigência",
    descricao: "Preço de venda vigente de cada bateria.",
    colunas: [
      PRODUTO,
      { chave: "preco", rotulo: "Preço (R$)", tipo: "moeda", obrigatorio: false, ajuda: "Preço de tabela. Vazio só com qualidade pendente.", exemplo: "599,00" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  {
    id: "despesas_fixas", aba: "Despesas fixas", titulo: "Despesas fixas", importavel: true, chave: "Categoria + vigência",
    descricao: "Valor mensal por categoria. Informe só o que é do segmento de baterias ou já alocado com critério aprovado pelo proprietário.",
    colunas: [
      { chave: "categoria", rotulo: "Categoria", tipo: "texto", obrigatorio: true, max: 80, ajuda: "Ex.: Aluguel (parcela do segmento).", exemplo: "Aluguel (exemplo)" },
      { chave: "valor_mensal", rotulo: "Valor mensal (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Vazio só com qualidade pendente.", exemplo: "5.000,00" },
      { chave: "eh_financeira", rotulo: "É despesa financeira?", tipo: "simnao", obrigatorio: true, ajuda: "sim ou não. Financeiras ficam fora da DRE operacional.", exemplo: "não" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  {
    id: "despesas_variaveis", aba: "Despesas variáveis (%)", titulo: "Despesas variáveis percentuais", importavel: true, chave: "Nome + vigência",
    descricao: "Despesas que variam com o faturamento (ex.: comissão). Taxas de cartão e PIX vão na aba Taxas de recebimento.",
    colunas: [
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 80, ajuda: "", exemplo: "Comissão (exemplo)" },
      { chave: "taxa", rotulo: "Percentual (%)", tipo: "percentual", obrigatorio: false, aceitaZero: true, ajuda: "Ex.: 3,5 para 3,5%. Vazio só com qualidade pendente.", exemplo: "3,5" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  {
    id: "despesas_variaveis_unitarias", aba: "Despesas variáveis (R$)", titulo: "Despesas variáveis em reais por unidade", importavel: true, chave: "Nome + vigência",
    descricao: "Despesa operacional por bateria vendida (ex.: embalagem). Nunca taxa de cartão ou PIX.",
    colunas: [
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 80, ajuda: "", exemplo: "Embalagem (exemplo)" },
      { chave: "valor_unitario", rotulo: "Valor por unidade (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Vazio só com qualidade pendente.", exemplo: "4,50" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  {
    id: "tributos_venda", aba: "Tributos", titulo: "Tributos sobre a venda", importavel: true, chave: "Nome + vigência",
    descricao: "Alíquotas sobre a venda. Confirme com a contabilidade; o sistema não presume regime tributário.",
    colunas: [
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 80, ajuda: "", exemplo: "Tributo (exemplo)" },
      { chave: "taxa", rotulo: "Alíquota (%)", tipo: "percentual", obrigatorio: false, aceitaZero: true, ajuda: "Ex.: 6 para 6%. Vazio só com qualidade pendente.", exemplo: "6" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  // ------------------------------------------------------- somente coleta
  {
    id: "condicoes_pagamento", aba: "Taxas de recebimento", titulo: "Taxas de recebimento (coleta)", importavel: false, chave: "Código + vigência",
    descricao: "Taxa efetiva por modalidade (PIX, débito, crédito). Nesta fase, só para coleta: o cadastro é feito na tela Despesas variáveis.",
    colunas: [
      { chave: "codigo", rotulo: "Código", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "Ex.: CREDITO_3X.", exemplo: "EX_CREDITO_3X" },
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 80, ajuda: "", exemplo: "Crédito 3x (exemplo)" },
      { chave: "modalidade", rotulo: "Modalidade", tipo: "opcao", obrigatorio: true, opcoes: ["dinheiro", "pix", "debito", "credito_vista", "credito_parcelado"], ajuda: "dinheiro, pix, debito, credito_vista ou credito_parcelado.", exemplo: "credito_parcelado" },
      { chave: "parcelas", rotulo: "Parcelas", tipo: "inteiro", obrigatorio: true, ajuda: "1 para à vista.", exemplo: "3" },
      { chave: "taxa_efetiva", rotulo: "Taxa efetiva (%)", tipo: "percentual", obrigatorio: false, aceitaZero: true, ajuda: "Do contrato com a adquirente.", exemplo: "4,9" },
      ...VIGENCIA,
      ...ORIGEM,
    ],
  },
  {
    id: "projecoes", aba: "Projeções mensais", titulo: "Projeções mensais agregadas (coleta)", importavel: false, chave: "Código",
    descricao: "Valores agregados previstos para um mês do segmento. Projeção, não resultado realizado. Cadastro na tela DRE gerencial.",
    colunas: [
      { chave: "codigo", rotulo: "Código", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "", exemplo: "EX-2027-01" },
      { chave: "competencia", rotulo: "Mês (DD/MM/AAAA, dia 1)", tipo: "data", obrigatorio: true, ajuda: "", exemplo: "01/01/2027" },
      { chave: "receita_bruta", rotulo: "Receita bruta (R$)", tipo: "moeda", obrigatorio: false, ajuda: "", exemplo: "200.000,00" },
      { chave: "descontos", rotulo: "Descontos (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "0,00" },
      { chave: "tributos", rotulo: "Tributos (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "20.000,00" },
      { chave: "cmv", rotulo: "CMV (R$)", tipo: "moeda", obrigatorio: false, ajuda: "", exemplo: "119.000,00" },
      { chave: "despesas_variaveis", rotulo: "Despesas variáveis (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "6.000,00" },
      { chave: "taxas_financeiras", rotulo: "Taxas de recebimento (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "5.000,00" },
      { chave: "despesas_fixas", rotulo: "Despesas fixas (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "30.000,00" },
      ...ORIGEM,
    ],
  },
  {
    id: "composicao_vendas", aba: "Composição prevista", titulo: "Composição prevista de vendas (coleta)", importavel: false, chave: "Projeção + bateria",
    descricao: "Quantidade prevista por bateria num mês. Não é registro de vendas realizadas.",
    colunas: [
      { chave: "projecao_codigo", rotulo: "Código da projeção", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "", exemplo: "EX-MIX-2027-01" },
      PRODUTO,
      { chave: "quantidade", rotulo: "Quantidade prevista", tipo: "decimal", obrigatorio: true, ajuda: "", exemplo: "120" },
      { chave: "preco_venda", rotulo: "Preço previsto (R$)", tipo: "moeda", obrigatorio: false, ajuda: "Vazio = preço de tabela vigente.", exemplo: "" },
      { chave: "desconto", rotulo: "Desconto médio (%)", tipo: "percentual", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "0" },
    ],
  },
  {
    id: "capital_operacional", aba: "Capital operacional", titulo: "Capital operacional (coleta)", importavel: false, chave: "Segmento + mês + posição",
    descricao: "Ativos e passivos operacionais do segmento de baterias num mês. Não é capital social nem patrimônio líquido. Cadastro na tela Rentabilidade.",
    colunas: [
      { chave: "competencia", rotulo: "Mês (DD/MM/AAAA, dia 1)", tipo: "data", obrigatorio: true, ajuda: "", exemplo: "01/01/2027" },
      { chave: "momento", rotulo: "Posição", tipo: "opcao", obrigatorio: true, opcoes: ["inicio", "fim", "referencia"], ajuda: "inicio, fim ou referencia.", exemplo: "referencia" },
      { chave: "estoque", rotulo: "Estoque médio ao custo (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "200.000,00" },
      { chave: "contas_receber", rotulo: "Contas a receber (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "40.000,00" },
      { chave: "disponibilidades", rotulo: "Disponibilidades operacionais (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "30.000,00" },
      { chave: "equipamentos", rotulo: "Equipamentos e instalações (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "80.000,00" },
      { chave: "veiculos", rotulo: "Veículos do segmento (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "60.000,00" },
      { chave: "fornecedores", rotulo: "Obrigações com fornecedores (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "90.000,00" },
      { chave: "criterio_avaliacao", rotulo: "Critério de avaliação", tipo: "texto", obrigatorio: true, max: 300, ajuda: "", exemplo: "Estoque ao custo médio (exemplo)" },
      ...ORIGEM,
    ],
  },
  {
    id: "investimentos", aba: "Investimentos", titulo: "Investimentos (coleta)", importavel: false, chave: "Código",
    descricao: "Projetos com fluxo de caixa incremental. Não inclua investimentos financeiros. Cadastro na tela ROI e investimentos.",
    colunas: [
      { chave: "codigo", rotulo: "Código", tipo: "codigo", obrigatorio: true, max: 20, ajuda: "", exemplo: "EX-INV" },
      { chave: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 120, ajuda: "", exemplo: "Projeto (exemplo)" },
      { chave: "investimento_inicial", rotulo: "Investimento inicial (R$)", tipo: "moeda", obrigatorio: true, ajuda: "", exemplo: "10.000,00" },
      { chave: "horizonte", rotulo: "Horizonte (meses)", tipo: "inteiro", obrigatorio: true, ajuda: "", exemplo: "12" },
      { chave: "beneficio_mensal", rotulo: "Benefício incremental por mês (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "Fluxo constante; para fluxo variável, anexe o detalhamento.", exemplo: "1.500,00" },
      { chave: "custo_mensal", rotulo: "Custo incremental por mês (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "200,00" },
      { chave: "valor_residual", rotulo: "Valor residual (R$)", tipo: "moeda", obrigatorio: false, aceitaZero: true, ajuda: "", exemplo: "" },
      { chave: "tma", rotulo: "TMA (% ao ano)", tipo: "percentual", obrigatorio: false, aceitaZero: true, ajuda: "Taxa mínima exigida pelo gestor. Nunca presumida.", exemplo: "12" },
      ...ORIGEM,
    ],
  },
];

export const MODELOS_IMPORTAVEIS = MODELOS.filter((m) => m.importavel) as ReadonlyArray<Modelo & { id: ModeloImportavel }>;

export function modeloPorId(id: string): (Modelo & { id: ModeloImportavel }) | undefined {
  return MODELOS_IMPORTAVEIS.find((m) => m.id === id);
}

/** Limites de segurança da importação. */
export const LIMITES = {
  bytes: 2 * 1024 * 1024,
  /** Soma dos tamanhos descompactados das partes lidas (proteção contra arquivo-bomba). */
  bytesDescompactados: 20 * 1024 * 1024,
  linhas: 1000,
} as const;
