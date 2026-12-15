/** Campos dos cadastros da Fase 11. Sem dependências: usado também no navegador. */
export const CAMPOS_CAPITAL = [
  { coluna: "estoque", rotulo: "Estoque médio avaliado ao custo", tipo: "ativo" },
  { coluna: "contas_receber", rotulo: "Contas a receber operacionais", tipo: "ativo" },
  { coluna: "disponibilidades", rotulo: "Disponibilidades necessárias à operação", tipo: "ativo" },
  { coluna: "equipamentos", rotulo: "Equipamentos", tipo: "ativo" },
  { coluna: "instalacoes", rotulo: "Instalações", tipo: "ativo" },
  { coluna: "veiculos", rotulo: "Veículos atribuídos ao segmento", tipo: "ativo" },
  { coluna: "outros_ativos", rotulo: "Outros ativos operacionais", tipo: "ativo" },
  { coluna: "fornecedores", rotulo: "Obrigações com fornecedores", tipo: "passivo" },
  { coluna: "outros_passivos", rotulo: "Outros passivos operacionais", tipo: "passivo" },
] as const;

export const CATEGORIAS: Record<string, string> = {
  marketing: "Campanha de marketing",
  equipamentos: "Aquisição de equipamentos",
  tecnologia: "Tecnologia",
  expansao: "Expansão operacional",
  reducao_custos: "Redução de custos",
  outros: "Outros",
};

export const MOMENTOS: Record<string, string> = {
  referencia: "Posição de referência (uma data)",
  inicio: "Início do mês",
  fim: "Fim do mês",
};
