"use client";

/**
 * Gráficos do dashboard (Fase 07). Só desenham: os números chegam prontos do
 * motor como texto decimal e rótulos já formatados. `Number(...)` aqui serve
 * apenas para posicionar as barras; nunca é fonte de indicador.
 */
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIE_1 = "#257de0"; // preço atual
const SERIE_2 = "#f47230"; // preço-alvo
// Verde só para quem atinge a meta. Contribuição positiva abaixo da meta fica neutra:
// cobrir custos variáveis não é lucro nem rentabilidade satisfatória.
const FAIXA = {
  meta: { cor: "#0aac23", rotulo: "Atinge a meta" },
  positiva: { cor: "#64748b", rotulo: "Contribuição positiva, abaixo da meta" },
  nula: { cor: "#fbb315", rotulo: "Contribuição nula" },
  negativa: { cor: "#dc3c3d", rotulo: "Contribuição negativa" },
} as const;
export type FaixaMargem = keyof typeof FAIXA;
const EIXO = { fontSize: 12, fill: "#5b6779" };

export interface PontoPreco { codigo: string; atual: string; alvo: string; atualTexto: string; alvoTexto: string; reajusteTexto: string }
export interface PontoMargem { codigo: string; margem: string; margemTexto: string; faixa: FaixaMargem }
export interface PontoDesconto { rotulo: string; margem: string; margemTexto: string }
export interface PontoDistribuicao { titulo: string; quantidade: number }

const altura = (n: number) => Math.max(160, n * 44 + 60);

function DicaPreco({ active, payload }: { active?: boolean; payload?: Array<{ payload: PontoPreco }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="rounded-md border border-borda bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold">{p.codigo}</p>
      <p>Preço atual: {p.atualTexto}</p>
      <p>Preço-alvo: {p.alvoTexto}</p>
      <p>Reajuste necessário: {p.reajusteTexto}</p>
    </div>
  );
}

export function GraficoPrecos({ dados }: { dados: PontoPreco[] }) {
  const linhas = dados.map((d) => ({ ...d, atualN: Number(d.atual), alvoN: Number(d.alvo) }));
  return (
    <ResponsiveContainer width="100%" height={altura(dados.length)}>
      <BarChart data={linhas} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }} barGap={2} barCategoryGap="22%">
        <CartesianGrid horizontal={false} stroke="#e3e8ef" />
        <XAxis type="number" tick={EIXO} tickFormatter={(v: number) => `R$ ${v.toLocaleString("pt-BR")}`} />
        <YAxis type="category" dataKey="codigo" tick={EIXO} width={72} />
        <Tooltip content={<DicaPreco />} cursor={{ fill: "#f5f7fa" }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="atualN" name="Preço atual" fill={SERIE_1} radius={[0, 4, 4, 0]} isAnimationActive={false} />
        <Bar dataKey="alvoN" name="Preço-alvo" fill={SERIE_2} radius={[0, 4, 4, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficoMargens({ dados }: { dados: PontoMargem[] }) {
  const linhas = dados.map((d) => ({ ...d, n: Number(d.margem) * 100 }));
  const presentes = (Object.keys(FAIXA) as FaixaMargem[]).filter((f) => dados.some((d) => d.faixa === f));
  return (
    <>
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 px-2 text-xs text-suave" aria-label="Legenda das cores">
      {presentes.map((f) => (
        <li key={f} className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: FAIXA[f].cor }} aria-hidden />
          {FAIXA[f].rotulo}
        </li>
      ))}
    </ul>
    <ResponsiveContainer width="100%" height={altura(dados.length)}>
      <BarChart data={linhas} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#e3e8ef" />
        <XAxis type="number" tick={EIXO} tickFormatter={(v: number) => `${v.toLocaleString("pt-BR")}%`} />
        <YAxis type="category" dataKey="codigo" tick={EIXO} width={72} />
        <Tooltip
          cursor={{ fill: "#f5f7fa" }}
          formatter={(_v, _n, item) => [`${(item.payload as PontoMargem).margemTexto} (${FAIXA[(item.payload as PontoMargem).faixa].rotulo.toLowerCase()})`, "Margem de contribuição"]}
        />
        <Bar dataKey="n" name="Margem de contribuição %" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {linhas.map((d) => <Cell key={d.codigo} fill={FAIXA[d.faixa].cor} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    </>
  );
}

export function GraficoDescontos({ dados }: { dados: PontoDesconto[] }) {
  const linhas = dados.map((d) => ({ ...d, n: Number(d.margem) * 100 }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={linhas} margin={{ left: 0, right: 16, top: 20, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke="#e3e8ef" />
        <XAxis dataKey="rotulo" tick={EIXO} />
        <YAxis tick={EIXO} tickFormatter={(v: number) => `${v.toLocaleString("pt-BR")}%`} width={48} />
        <Tooltip cursor={{ fill: "#f5f7fa" }} formatter={(_v, _n, item) => [(item.payload as PontoDesconto).margemTexto, "Margem de contribuição média"]} />
        <Bar dataKey="n" fill={SERIE_1} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          <LabelList dataKey="margemTexto" position="top" fontSize={12} fill="#0f172a" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficoDistribuicao({ dados }: { dados: PontoDistribuicao[] }) {
  return (
    <ResponsiveContainer width="100%" height={altura(dados.length)}>
      <BarChart data={dados} layout="vertical" margin={{ left: 8, right: 32, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#e3e8ef" />
        <XAxis type="number" allowDecimals={false} tick={EIXO} />
        <YAxis type="category" dataKey="titulo" tick={EIXO} width={230} />
        <Tooltip cursor={{ fill: "#f5f7fa" }} formatter={(v) => [String(v), "Baterias"]} />
        <Bar dataKey="quantidade" fill={SERIE_1} radius={[0, 4, 4, 0]} isAnimationActive={false} label={{ position: "right", fontSize: 12, fill: "#0f172a" }} />
      </BarChart>
    </ResponsiveContainer>
  );
}
