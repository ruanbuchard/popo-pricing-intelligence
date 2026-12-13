import { Card } from "@/components/ui/card";
import { SeloQualidade } from "@/components/ui/selo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hojeSP, moedaBR, percentualBR } from "@/modules/cadastros/formatar";
import { carregarRateio } from "@/modules/dados/parametros";

/** Rateio calculado pelo motor com os valores vigentes hoje (REV-01: sempre estimado). */
export async function CartaoRateio() {
  const supabase = await createSupabaseServerClient();
  const hoje = hojeSP();
  const r = await carregarRateio(supabase, hoje);
  const item = (rotulo: string, valor: string | null, status: string, formato: (v: string) => string) => (
    <div className="min-w-40">
      <p className="text-xs text-suave">{rotulo}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{valor === null ? "Pendente" : formato(valor)}</p>
      <SeloQualidade status={status} />
    </div>
  );
  return (
    <Card className="mb-6 p-5">
      <h2 className="text-sm font-semibold">Rateio estimado das despesas fixas (vigente hoje)</h2>
      <p className="mt-0.5 text-xs text-suave">
        Despesas fixas operacionais ÷ faturamento previsto, calculado pelo motor financeiro. Despesas financeiras ficam fora. Por usar uma previsão, o resultado é sempre estimado e nunca definitivo.
      </p>
      <div className="mt-4 flex flex-wrap gap-8">
        {item("Despesas fixas operacionais", r.despesasFixas.valor, r.despesasFixas.status, (v) => moedaBR(v))}
        {item("Faturamento previsto", r.faturamentoPrevisto.valor, r.faturamentoPrevisto.status, (v) => moedaBR(v))}
        {item("Rateio sobre o preço", r.percentual.valor, r.percentual.status, percentualBR)}
      </div>
      {r.percentual.valor === null && r.percentual.motivo ? <p className="mt-3 text-xs text-negativo">{r.percentual.motivo}</p> : null}
    </Card>
  );
}
