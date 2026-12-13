import type { Papel } from "@/lib/auth";

export type IconeNav =
  | "dashboard" | "precificacao" | "simulador" | "ia" | "baterias" | "fornecedores" | "custos"
  | "tributos" | "variaveis" | "fixas" | "pagamento" | "usadas" | "politica" | "auditoria" | "configuracoes";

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
  { grupo: "Visão geral", itens: [{ rotulo: "Dashboard", href: "/", icone: "dashboard" }] },
  {
    grupo: "Inteligência financeira",
    itens: [
      { rotulo: "Precificação", href: "/inteligencia/precificacao", icone: "precificacao", emDesenvolvimento: "Fase 06" },
      { rotulo: "Simulador comercial", href: "/inteligencia/simulador", icone: "simulador", emDesenvolvimento: "Fase 06" },
      { rotulo: "Analista IA", href: "/inteligencia/analista-ia", icone: "ia", emDesenvolvimento: "Fase 08" },
    ],
  },
  {
    grupo: "Cadastros",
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
      { rotulo: "Condições de pagamento", href: "/configuracoes/condicoes-pagamento", icone: "pagamento", papeis: FIN },
      { rotulo: "Baterias usadas", href: "/configuracoes/baterias-usadas", icone: "usadas", papeis: FIN },
      { rotulo: "Política de preços", href: "/configuracoes/politica-precos", icone: "politica", papeis: FIN },
    ],
  },
  {
    grupo: "Administração",
    itens: [
      { rotulo: "Auditoria", href: "/administracao/auditoria", icone: "auditoria", papeis: FIN },
      { rotulo: "Configurações", href: "/administracao/configuracoes", icone: "configuracoes" },
    ],
  },
];
