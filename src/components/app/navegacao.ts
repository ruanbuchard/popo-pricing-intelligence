import type { Papel } from "@/lib/auth";

export type IconeNav =
  | "dashboard" | "precificacao" | "simulador" | "dre" | "rentabilidade" | "investimentos" | "ia" | "baterias" | "fornecedores" | "custos"
  | "tributos" | "variaveis" | "fixas" | "pagamento" | "usadas" | "politica" | "auditoria"
  | "importacao" | "configuracoes";

export interface ItemNav {
  rotulo: string;
  href: string;
  icone: IconeNav;
  /** Fase em que a tela fica pronta; ausente = disponível. */
  emDesenvolvimento?: string;
  /** Perfis que podem abrir. Ausente = todos. */
  papeis?: readonly Papel[];
}

const FIN: readonly Papel[] = ["admin", "gestor"];

export const NAVEGACAO: { grupo: string; itens: ItemNav[] }[] = [
  { grupo: "Visão gerencial", itens: [{ rotulo: "Dashboard", href: "/", icone: "dashboard" }] },
  {
    grupo: "Inteligência financeira",
    itens: [
      { rotulo: "Precificação", href: "/inteligencia/precificacao", icone: "precificacao", papeis: FIN },
      { rotulo: "Simulador financeiro", href: "/inteligencia/simulador", icone: "simulador", papeis: FIN },
      { rotulo: "DRE gerencial", href: "/inteligencia/dre", icone: "dre", papeis: FIN },
      { rotulo: "Rentabilidade", href: "/inteligencia/rentabilidade", icone: "rentabilidade", papeis: FIN },
      { rotulo: "ROI e investimentos", href: "/inteligencia/investimentos", icone: "investimentos", papeis: FIN },
      { rotulo: "Analista IA", href: "/inteligencia/analista-ia", icone: "ia", papeis: FIN },
    ],
  },
  {
    grupo: "Produtos e custos",
    itens: [
      { rotulo: "Baterias", href: "/cadastros/baterias", icone: "baterias", papeis: FIN },
      { rotulo: "Fornecedores", href: "/cadastros/fornecedores", icone: "fornecedores", papeis: FIN },
      { rotulo: "Histórico de custos", href: "/cadastros/custos", icone: "custos", papeis: FIN },
    ],
  },
  {
    grupo: "Configurações financeiras",
    itens: [
      { rotulo: "Tributos", href: "/configuracoes/tributos", icone: "tributos", papeis: FIN },
      { rotulo: "Despesas variáveis", href: "/configuracoes/despesas-variaveis", icone: "variaveis", papeis: FIN },
      { rotulo: "Despesas fixas e faturamento", href: "/configuracoes/despesas-fixas", icone: "fixas", papeis: FIN },
      { rotulo: "Metas de rentabilidade", href: "/configuracoes/metas-rentabilidade", icone: "politica", papeis: FIN },
    ],
  },
  {
    grupo: "Administração",
    itens: [
      { rotulo: "Importação", href: "/administracao/importacao", icone: "importacao", papeis: FIN },
      { rotulo: "Auditoria", href: "/administracao/auditoria", icone: "auditoria", papeis: FIN },
      { rotulo: "Configurações", href: "/administracao/configuracoes", icone: "configuracoes" },
    ],
  },
];
