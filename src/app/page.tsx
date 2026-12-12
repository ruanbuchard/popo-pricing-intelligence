const fases = [
  { nome: "Fase 00 — Descoberta e planejamento", status: "Concluída" },
  { nome: "Fase 01 — Requisitos e regras de negócio", status: "Concluída" },
  { nome: "Fase 02 — Arquitetura e modelagem de dados", status: "Concluída" },
  { nome: "Fase 03 — Ambientes e repositório", status: "Concluída" },
  { nome: "Fase 04 — Motor financeiro", status: "Concluída" },
  { nome: "Fase 04.1 — Auditoria técnica e financeira", status: "Em homologação" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-16">
      <p
        role="status"
        className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900"
      >
        Dados fictícios para demonstração. Nenhum número aqui representa a Popô Baterias.
      </p>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Popô Pricing Intelligence</h1>
        <p className="text-zinc-600">
          Formação de preços, margem de contribuição e simulação de descontos para baterias, com
          cálculo determinístico e auditável.
        </p>
      </header>
      <section aria-labelledby="fases" className="flex flex-col gap-3">
        <h2 id="fases" className="text-lg font-semibold">
          Andamento do projeto
        </h2>
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200">
          {fases.map((fase) => (
            <li key={fase.nome} className="flex items-center justify-between px-4 py-3 text-sm">
              <span>{fase.nome}</span>
              <span className="text-zinc-500">{fase.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
