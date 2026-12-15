import type { Metadata } from "next";
import { Aviso } from "@/components/analise/blocos";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Despesas variáveis" };

/**
 * Despesas variáveis em duas seções:
 * - operacionais (comissão, garantia...): tabela despesas_variaveis;
 * - operacionais em reais por unidade (Fase 10): tabela despesas_variaveis_unitarias;
 * - financeiras (taxas de PIX, débito e crédito por modalidade): tabela condicoes_pagamento.
 * As tabelas, vigências e cálculos são os mesmos de antes; só a tela foi unificada.
 */
export default function Pagina({ searchParams }: PageProps<"/configuracoes/despesas-variaveis">) {
  return (
    <PaginaCadastros
      titulo="Despesas variáveis"
      grupo="Configurações financeiras"
      descricao="Despesas que acompanham cada venda, em percentual do preço ou em reais por unidade. Ficam separadas em operacionais e financeiras (taxas de recebimento por modalidade)."
      caminho="/configuracoes/despesas-variaveis"
      chaves={["despesas_variaveis", "despesas_variaveis_unitarias", "condicoes_pagamento"]}
      searchParams={searchParams}
      extra={
        <div className="mb-6 flex flex-col gap-3">
          <nav aria-label="Seções de despesas variáveis" className="flex flex-wrap gap-2 text-sm">
            <a href="#despesas_variaveis" className="rounded-md border border-borda bg-white px-3 py-1.5 font-medium hover:border-primaria">
              Despesas variáveis operacionais
            </a>
            <a href="#despesas_variaveis_unitarias" className="rounded-md border border-borda bg-white px-3 py-1.5 font-medium hover:border-primaria">
              Operacionais em reais por unidade
            </a>
            <a href="#condicoes_pagamento" className="rounded-md border border-borda bg-white px-3 py-1.5 font-medium hover:border-primaria">
              Despesas variáveis financeiras (taxas de recebimento)
            </a>
          </nav>
          <Aviso tom="neutro" titulo="Cada despesa entra uma única vez no cálculo" papel="note">
            As operacionais incidem em toda venda. A financeira depende da modalidade de recebimento (PIX, débito, crédito à vista ou
            parcelado) e entra só na precificação daquela modalidade. Taxas de recebimento não fazem parte do custo de aquisição: as
            compras de fornecedores são pagas por boleto, sem encargo presumido.
          </Aviso>
        </div>
      }
    />
  );
}
