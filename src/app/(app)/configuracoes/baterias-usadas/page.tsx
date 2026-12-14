import type { Metadata } from "next";
import { Aviso } from "@/components/analise/blocos";
import { PaginaCadastros } from "@/components/cadastros/pagina-cadastros";

export const metadata: Metadata = { title: "Baterias usadas" };

export default function Pagina({ searchParams }: PageProps<"/configuracoes/baterias-usadas">) {
  return (
    <PaginaCadastros
      titulo="Baterias usadas"
      grupo="Evolução futura"
      descricao="Categorias por tamanho e regras do adicional sem devolução. O desconto comercial incide só sobre a bateria nova."
      caminho="/configuracoes/baterias-usadas"
      chaves={["categorias_devolucao", "regras_bateria_usada"]}
      searchParams={searchParams}
      extra={
        <div className="mb-6">
          <Aviso tom="neutro" titulo="Funcionalidade futura, fora do fluxo principal do MVP" papel="note">
            Os cadastros foram preservados, mas a bateria usada não entra na precificação nem no simulador. Ela volta à análise quando o
            impacto econômico na composição do custo e da rentabilidade for validado.
          </Aviso>
        </div>
      }
    />
  );
}
