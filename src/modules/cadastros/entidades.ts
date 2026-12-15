/**
 * Definição dos cadastros da Fase 05. Uma única configuração alimenta a tabela,
 * o formulário, a validação no servidor e a leitura com `::text` (REV-04).
 *
 * Modos:
 * - cadastro: registros com código e situação ativa/inativa (editar e inativar).
 * - vigencia: parâmetros financeiros com período de validade. O valor nunca é
 *   editado: encerra-se a vigência e registra-se um novo valor (histórico).
 * - historico: custos. Nunca são alterados; correção é um registro novo.
 */
export type TipoCampo =
  | "texto" | "textoLongo" | "codigo" | "moeda" | "percentual" | "decimal" | "inteiro" | "data" | "opcoes" | "referencia";

export interface Campo {
  nome: string;
  rotulo: string;
  tipo: TipoCampo;
  obrigatorio?: boolean;
  /** Valor financeiro que pode ficar vazio quando o status é "pendente" (RN-Q02). */
  valorFinanceiro?: boolean;
  opcoes?: readonly { valor: string; rotulo: string }[];
  referencia?: { entidade: ChaveEntidade; somenteAtivos?: boolean };
  ajuda?: string;
  /** Pode ser alterado depois de criado (só no modo cadastro). */
  editavel?: boolean;
  /** Aparece na tabela. */
  listar?: boolean;
  max?: number;
  casas?: number;
  /** Componente opcional do custo efetivo de aquisição (Fase 10). */
  componenteCusto?: boolean;
  /** Limites para percentuais, em fração. */
  minimo?: string;
  maximoExclusivo?: string;
}

export type ChaveEntidade =
  | "fornecedores" | "categorias_devolucao" | "produtos" | "precos_tabela" | "custos_aquisicao" | "custos_reposicao"
  | "tributos_venda" | "despesas_variaveis" | "despesas_variaveis_unitarias" | "despesas_fixas" | "faturamento_previsto" | "condicoes_pagamento"
  | "politicas_preco" | "regras_bateria_usada";

export interface Entidade {
  chave: ChaveEntidade;
  titulo: string;
  singular: string;
  descricao: string;
  modo: "cadastro" | "vigencia" | "historico";
  campos: readonly Campo[];
  /** Colunas de qualidade (status, origem, data de referência, responsável). */
  qualidade: boolean;
  /** Como mostrar um registro em listas de referência. */
  rotuloRegistro?: (linha: Record<string, unknown>) => string;
  ordenarPor: { coluna: string; crescente: boolean }[];
}

export const MODALIDADES = [
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "pix", rotulo: "PIX" },
  { valor: "debito", rotulo: "Débito" },
  { valor: "credito_vista", rotulo: "Crédito à vista" },
  { valor: "credito_parcelado", rotulo: "Crédito parcelado" },
] as const;

export const STATUS_QUALIDADE = [
  { valor: "ficticia", rotulo: "Fictícia" },
  { valor: "estimada", rotulo: "Estimada" },
  { valor: "confirmada", rotulo: "Confirmada" },
  { valor: "pendente", rotulo: "Pendente" },
] as const;

const codigo = (rotulo = "Código"): Campo => ({
  nome: "codigo", rotulo, tipo: "codigo", obrigatorio: true, listar: true,
  ajuda: "Letras maiúsculas, números, hífen ou sublinhado (2 a 20).",
});

export const ENTIDADES: Record<ChaveEntidade, Entidade> = {
  fornecedores: {
    chave: "fornecedores", titulo: "Fornecedores", singular: "fornecedor", modo: "cadastro", qualidade: false,
    descricao: "Distribuidores de baterias. Fornecedores inativos continuam no histórico de custos.",
    campos: [
      codigo("Identificação interna"),
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, editavel: true, listar: true, max: 120 },
      { nome: "contato", rotulo: "Contato", tipo: "texto", editavel: true, listar: true, max: 200 },
      { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo", editavel: true, max: 1000 },
    ],
    rotuloRegistro: (l) => `${l.codigo} · ${l.nome}`,
    ordenarPor: [{ coluna: "nome", crescente: true }],
  },
  categorias_devolucao: {
    chave: "categorias_devolucao", titulo: "Categorias de devolução", singular: "categoria", modo: "cadastro", qualidade: false,
    descricao: "Agrupam as baterias por tamanho para as regras da bateria usada (H-04).",
    campos: [
      codigo(),
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, editavel: true, listar: true, max: 80 },
    ],
    rotuloRegistro: (l) => `${l.codigo} · ${l.nome}`,
    ordenarPor: [{ coluna: "codigo", crescente: true }],
  },
  produtos: {
    chave: "produtos", titulo: "Baterias", singular: "bateria", modo: "cadastro", qualidade: false,
    descricao: "Modelos de baterias vendidos. O preço de tabela fica em registros com vigência, logo abaixo.",
    campos: [
      codigo("Código interno"),
      { nome: "marca", rotulo: "Marca", tipo: "texto", obrigatorio: true, editavel: true, listar: true, max: 60 },
      { nome: "modelo", rotulo: "Modelo", tipo: "texto", obrigatorio: true, editavel: true, listar: true, max: 80 },
      { nome: "descricao", rotulo: "Descrição", tipo: "textoLongo", editavel: true, max: 500 },
      {
        nome: "categoria", rotulo: "Categoria", tipo: "opcoes", obrigatorio: true, editavel: true, listar: true,
        opcoes: [
          { valor: "automotiva", rotulo: "Automotiva" }, { valor: "motocicleta", rotulo: "Motocicleta" },
          { valor: "pesada", rotulo: "Pesada" }, { valor: "estacionaria", rotulo: "Estacionária" },
        ],
      },
      { nome: "capacidade_ah", rotulo: "Capacidade (Ah)", tipo: "decimal", obrigatorio: true, editavel: true, listar: true, casas: 1 },
      {
        nome: "tecnologia", rotulo: "Tecnologia", tipo: "opcoes", editavel: true, listar: true,
        opcoes: [
          { valor: "chumbo_acido", rotulo: "Chumbo-ácido" }, { valor: "efb", rotulo: "EFB" },
          { valor: "agm", rotulo: "AGM" }, { valor: "litio", rotulo: "Lítio" },
        ],
      },
      { nome: "fornecedor_id", rotulo: "Fornecedor principal", tipo: "referencia", editavel: true, listar: true, referencia: { entidade: "fornecedores", somenteAtivos: true } },
      { nome: "categoria_devolucao_id", rotulo: "Categoria de devolução", tipo: "referencia", editavel: true, listar: true, referencia: { entidade: "categorias_devolucao", somenteAtivos: true } },
    ],
    rotuloRegistro: (l) => `${l.codigo} · ${l.marca} ${l.modelo}`,
    ordenarPor: [{ coluna: "codigo", crescente: true }],
  },
  precos_tabela: {
    chave: "precos_tabela", titulo: "Preços de tabela", singular: "preço de tabela", modo: "vigencia", qualidade: true,
    descricao: "Preço de lista de cada bateria, com devolução da usada. Um produto não pode ter dois preços vigentes ao mesmo tempo.",
    campos: [
      { nome: "produto_id", rotulo: "Bateria", tipo: "referencia", obrigatorio: true, listar: true, referencia: { entidade: "produtos", somenteAtivos: true } },
      { nome: "preco", rotulo: "Preço de tabela", tipo: "moeda", valorFinanceiro: true, listar: true },
    ],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }],
  },
  custos_aquisicao: {
    chave: "custos_aquisicao", titulo: "Custos de aquisição", singular: "custo de aquisição", modo: "historico", qualidade: true,
    descricao: "Quanto a bateria custou na compra. Nunca é sobrescrito: uma correção é um registro novo que aponta o anterior.",
    campos: [
      { nome: "produto_id", rotulo: "Bateria", tipo: "referencia", obrigatorio: true, listar: true, referencia: { entidade: "produtos", somenteAtivos: true } },
      { nome: "fornecedor_id", rotulo: "Fornecedor", tipo: "referencia", listar: true, referencia: { entidade: "fornecedores" } },
      {
        nome: "custo_unitario", rotulo: "Custo unitário", tipo: "moeda", valorFinanceiro: true, listar: true, casas: 4,
        ajuda: "Custo efetivo de aquisição. Informe o valor consolidado, ou deixe vazio e detalhe os componentes abaixo: o sistema soma. Não repita valores já incluídos.",
      },
      { nome: "valor_mercadoria", rotulo: "Valor da mercadoria", tipo: "moeda", componenteCusto: true, ajuda: "Opcional. Necessário para detalhar os demais componentes." },
      { nome: "frete", rotulo: "Frete de aquisição", tipo: "moeda", componenteCusto: true },
      { nome: "seguro", rotulo: "Seguro", tipo: "moeda", componenteCusto: true },
      { nome: "tributos_nao_recuperaveis", rotulo: "Tributos não recuperáveis", tipo: "moeda", componenteCusto: true },
      { nome: "outras_despesas_aquisicao", rotulo: "Outras despesas atribuíveis à compra", tipo: "moeda", componenteCusto: true },
      { nome: "desconto_fornecedor", rotulo: "Desconto do fornecedor (reduz)", tipo: "moeda", componenteCusto: true },
      { nome: "bonificacao", rotulo: "Bonificação (reduz)", tipo: "moeda", componenteCusto: true, ajuda: "Hipótese H-10: tratamento a validar com a contabilidade." },
      { nome: "creditos_recuperaveis", rotulo: "Créditos tributários recuperáveis (reduz)", tipo: "moeda", componenteCusto: true, ajuda: "Só se a contabilidade confirmar. Não presumir regime tributário." },
    ],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }, { coluna: "criado_em", crescente: false }],
  },
  custos_reposicao: {
    chave: "custos_reposicao", titulo: "Custos de reposição", singular: "custo de reposição", modo: "historico", qualidade: true,
    descricao: "Quanto custaria comprar a mesma bateria hoje. Fica separado do custo de aquisição.",
    campos: [
      { nome: "produto_id", rotulo: "Bateria", tipo: "referencia", obrigatorio: true, listar: true, referencia: { entidade: "produtos", somenteAtivos: true } },
      { nome: "fornecedor_id", rotulo: "Fornecedor", tipo: "referencia", listar: true, referencia: { entidade: "fornecedores" } },
      { nome: "custo_unitario", rotulo: "Custo unitário", tipo: "moeda", valorFinanceiro: true, listar: true, casas: 4 },
    ],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }, { coluna: "criado_em", crescente: false }],
  },
  tributos_venda: {
    chave: "tributos_venda", titulo: "Tributos sobre a venda", singular: "tributo", modo: "vigencia", qualidade: true,
    descricao: "Percentuais parametrizáveis sobre o preço de venda. O regime tributário real da empresa não é presumido.",
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, listar: true, max: 80 },
      { nome: "taxa", rotulo: "Alíquota (%)", tipo: "percentual", valorFinanceiro: true, listar: true, minimo: "0", maximoExclusivo: "1" },
    ],
    ordenarPor: [{ coluna: "nome", crescente: true }, { coluna: "vigencia_inicio", crescente: false }],
  },
  despesas_variaveis: {
    chave: "despesas_variaveis", titulo: "Despesas variáveis operacionais", singular: "despesa variável operacional", modo: "vigencia", qualidade: true,
    descricao: "Percentuais sobre o preço ligados à venda, como comissão e garantia. Não cadastre aqui taxas de PIX, débito ou crédito: elas ficam nas despesas financeiras, para não contar duas vezes. Despesas em reais por unidade ficam na seção própria, logo abaixo.",
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, listar: true, max: 80 },
      { nome: "taxa", rotulo: "Percentual (%)", tipo: "percentual", valorFinanceiro: true, listar: true, minimo: "0", maximoExclusivo: "1" },
    ],
    ordenarPor: [{ coluna: "nome", crescente: true }, { coluna: "vigencia_inicio", crescente: false }],
  },  despesas_variaveis_unitarias: {
    chave: "despesas_variaveis_unitarias", titulo: "Despesas variáveis operacionais em reais", singular: "despesa variável em reais", modo: "vigencia", qualidade: true,
    descricao: "Valores fixos em reais por bateria vendida, como embalagem ou entrega. Somam-se ao custo no preço e entram uma única vez na DRE. Não cadastre aqui o que já está em percentual.",
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, listar: true, max: 80 },
      { nome: "valor_unitario", rotulo: "Valor por unidade", tipo: "moeda", valorFinanceiro: true, listar: true, casas: 4 },
    ],
    ordenarPor: [{ coluna: "nome", crescente: true }, { coluna: "vigencia_inicio", crescente: false }],
  },

  despesas_fixas: {
    chave: "despesas_fixas", titulo: "Despesas fixas mensais", singular: "despesa fixa", modo: "vigencia", qualidade: true,
    descricao: "Despesas atribuídas ao segmento de baterias. Despesas financeiras ficam fora do preço (RN-D02).",
    campos: [
      { nome: "categoria", rotulo: "Categoria", tipo: "texto", obrigatorio: true, listar: true, max: 80 },
      { nome: "valor_mensal", rotulo: "Valor mensal", tipo: "moeda", valorFinanceiro: true, listar: true },
      {
        nome: "eh_financeira", rotulo: "Natureza", tipo: "opcoes", obrigatorio: true, listar: true,
        opcoes: [{ valor: "false", rotulo: "Operacional" }, { valor: "true", rotulo: "Financeira (fora do preço)" }],
      },
    ],
    ordenarPor: [{ coluna: "categoria", crescente: true }, { coluna: "vigencia_inicio", crescente: false }],
  },
  faturamento_previsto: {
    chave: "faturamento_previsto", titulo: "Faturamento previsto", singular: "faturamento previsto", modo: "vigencia", qualidade: true,
    descricao: "Base do rateio das despesas fixas. Por ser previsão, o rateio é sempre estimado (REV-01).",
    campos: [{ nome: "valor_mensal", rotulo: "Faturamento mensal previsto", tipo: "moeda", valorFinanceiro: true, listar: true }],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }],
  },
  condicoes_pagamento: {
    chave: "condicoes_pagamento", titulo: "Despesas variáveis financeiras (taxas de recebimento)", singular: "taxa de recebimento", modo: "vigencia", qualidade: true,
    descricao: "Taxa efetiva de cada modalidade de recebimento das vendas (despesa financeira sobre a venda, não custo da mercadoria). Cartão: recebimento em D+1 com a taxa já descontada (H-01, evidência documental pendente).",
    campos: [
      codigo(),
      { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, listar: true, max: 80 },
      { nome: "modalidade", rotulo: "Modalidade", tipo: "opcoes", obrigatorio: true, listar: true, opcoes: MODALIDADES },
      { nome: "parcelas", rotulo: "Parcelas", tipo: "inteiro", obrigatorio: true, listar: true, ajuda: "1 para pagamentos à vista." },
      { nome: "taxa_efetiva", rotulo: "Taxa efetiva (%)", tipo: "percentual", valorFinanceiro: true, listar: true, minimo: "0", maximoExclusivo: "1" },
      { nome: "prazo_recebimento_dias", rotulo: "Prazo de recebimento (dias)", tipo: "inteiro", listar: true },
    ],
    ordenarPor: [{ coluna: "parcelas", crescente: true }, { coluna: "codigo", crescente: true }],
  },
  politicas_preco: {
    chave: "politicas_preco", titulo: "Metas de rentabilidade", singular: "meta de rentabilidade", modo: "vigencia", qualidade: true,
    descricao: "Margem operacional desejada, base de custo e modalidade de recebimento de referência usadas na formação de preços. Só uma meta vale por vez.",
    campos: [
      { nome: "margem_desejada", rotulo: "Margem operacional desejada (%)", tipo: "percentual", valorFinanceiro: true, listar: true, minimo: "0", maximoExclusivo: "1" },
      {
        nome: "base_custo", rotulo: "Base de custo da precificação", tipo: "opcoes", obrigatorio: true, listar: true,
        opcoes: [{ valor: "aquisicao", rotulo: "Custo de aquisição" }, { valor: "reposicao", rotulo: "Custo de reposição" }],
      },
      { nome: "condicao_pagamento_referencia", rotulo: "Modalidade de recebimento de referência (código)", tipo: "codigo", listar: true, ajuda: "Ex.: CREDITO-VISTA. É a condição usada no preço-alvo e na comparação das simulações." },
      {
        // Parâmetro comercial preservado (realinhamento): fora do foco do MVP, não aparece na lista.
        nome: "desconto_maximo_vendedor", rotulo: "Limite de desconto do Vendedor (%) · funcionalidade futura", tipo: "percentual", listar: false, minimo: "0", maximoExclusivo: "1",
        ajuda: "Opcional. Parâmetro comercial preservado para a futura consulta do Vendedor; não entra na formação de preços.",
      },
    ],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }],
  },
  regras_bateria_usada: {
    chave: "regras_bateria_usada", titulo: "Regras da bateria usada", singular: "regra da bateria usada", modo: "vigencia", qualidade: true,
    descricao: "Adicional cobrado sem a devolução da usada e benefício líquido de recebê-la, por categoria. O desconto comercial nunca incide sobre o adicional (H-02).",
    campos: [
      { nome: "categoria_devolucao_id", rotulo: "Categoria", tipo: "referencia", obrigatorio: true, listar: true, referencia: { entidade: "categorias_devolucao", somenteAtivos: true } },
      { nome: "adicional_sem_devolucao", rotulo: "Adicional sem devolução", tipo: "moeda", valorFinanceiro: true, listar: true },
      { nome: "beneficio_liquido", rotulo: "Benefício econômico líquido", tipo: "moeda", valorFinanceiro: true, listar: true },
      { nome: "percentual_despesas_adicional", rotulo: "Despesas sobre o adicional (%)", tipo: "percentual", valorFinanceiro: true, listar: true, minimo: "0", maximoExclusivo: "1" },
    ],
    ordenarPor: [{ coluna: "vigencia_inicio", crescente: false }],
  },
};

export const NUMERICOS: readonly TipoCampo[] = ["moeda", "percentual", "decimal"];

/** Colunas que vêm do banco como texto (REV-04). */
export function colunasNumericas(e: Entidade): string[] {
  return e.campos.filter((c) => NUMERICOS.includes(c.tipo)).map((c) => c.nome);
}

export function temVigencia(e: Entidade): boolean {
  return e.modo === "vigencia" || e.modo === "historico";
}
