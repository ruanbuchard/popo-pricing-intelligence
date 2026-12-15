"use client";

/**
 * Gráficos do dashboard (Fase 07). Só desenham: os números chegam prontos do
 * motor como texto decimal e rótulos já formatados. `Number(...)` aqui serve
 * apenas para posicionar as barras; nunca é fonte de indicador.
 */
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIE_1 = "#257de0"; // preço atual
const SERIE_2 = "#f47230"; // preço-alvo
const STATUS = { positiva: "#0aac23", nula: "#fbb315", negativa: "#dc3c3d" } as const;
const EIXO = { fontSize: 12, fill: "#5b6779" };

export interface PontoPreco { codigo: string; atual: string; alvo: string; atualTexto: string; alvoTexto: string; reajusteTexto: string }
export interface PontoMargem { codigo: string; margem: string; margemTexto: string; sinal: "positiva" | "nula" | "negativa" }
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
  return (
    <ResponsiveContainer width="100%" height={altura(dados.length)}>
      <BarChart data={linhas} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="#e3e8ef" />
        <XAxis type="number" tick={EIXO} tickFormatter={(v: number) => `${v.toLocaleString("pt-BR")}%`} />
        <YAxis type="category" dataKey="codigo" tick={EIXO} width={72} />
        <Tooltip
          cursor={{ fill: "#f5f7fa" }}
          formatter={(_v, _n, item) => [`${(item.payload as PontoMargem).margemTexto} (contribuição ${(item.payload as PontoMargem).sinal})`, "Margem de contribuição"]}
        />
        <Bar dataKey="n" name="Margem de contribuição %" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {linhas.map((d) => <Cell key={d.codigo} fill={STATUS[d.sinal]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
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
