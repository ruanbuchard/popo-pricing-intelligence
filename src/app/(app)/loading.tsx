/** Estado de carregamento das telas internas: esqueleto no formato da página, sem atraso artificial. */
export default function Carregando() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="animate-pulse motion-reduce:animate-none">
      <span className="sr-only">Carregando a página…</span>
      <div aria-hidden className="mb-6 flex flex-col gap-2">
        <div className="h-3 w-32 rounded bg-borda" />
        <div className="h-7 w-72 rounded bg-borda" />
        <div className="h-4 w-full max-w-xl rounded bg-borda/70" />
      </div>
      <div aria-hidden className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg border border-borda bg-white p-4">
            <div className="h-3 w-24 rounded bg-borda" />
            <div className="mt-3 h-6 w-28 rounded bg-borda" />
            <div className="mt-3 h-3 w-40 rounded bg-borda/70" />
          </div>
        ))}
      </div>
      <div aria-hidden className="h-64 rounded-lg border border-borda bg-white" />
    </div>
  );
}
