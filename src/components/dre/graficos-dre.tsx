"use client";

/**
 * Gráficos da DRE gerencial (Fase 10). Só desenham: os números chegam prontos do
 * motor como texto decimal, com rótulos já formatados. `Number(...)` serve apenas
 * para posicionar marcas; nunca é fonte de indicador.
 */
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIE_1 = "#257de0";
const SERIE_2 = "#f47230";
const NEGATIVO = "#dc3c3d";
const EIXO = { fontSize: 12, fill: "#5b6779" };
const GRADE = "#e3e8ef";
const reais = (v: number) => `R$ ${v.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;

export interface PontoSensibilidade {
  rotulo: string;
  resultado: string | null;
  resultadoTexto: string;
  margemTexto: string;
}

function DicaSensibilidade({ active, payload }: { active?: boolean; payload?: Array<{ payload: PontoSensibilidade }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="rounded-md border border-borda bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold">{p.rotulo}</p>
      <p>Resultado operacional: {p.resultadoTexto}</p>
      <p>Margem operacional: {p.margemTexto}</p>
    </div>
  );
}

export function GraficoSensibilidade({ dados }: { dados: PontoSensibilidade[] }) {
  const linhas = dados.filter((d) => d.resultado !== null).map((d) => ({ ...d, n: Number(d.resultado) }));
  const temNegativo = linhas.some((l) => l.n < 0);
  return (
    <>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 px-2 text-xs text-suave" aria-label="Legenda das cores">
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: SERIE_1 }} aria-hidden />
          Resultado operacional positivo ou zero
        </li>
        {temNegativo ? (
          <li className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: NEGATIVO }} aria-hidden />
            Resultado operacional negativo
          </li>
        ) : null}
      </ul>
      <ResponsiveContainer width="100%" height={Math.max(200, linhas.length * 40 + 50)}>
        <BarChart data={linhas} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }} barCategoryGap="24%">
          <CartesianGrid horizontal={false} stroke={GRADE} />
          <XAxis type="number" tick={EIXO} tickFormatter={reais} />
          <YAxis type="category" dataKey="rotulo" tick={EIXO} width={170} />
          <ReferenceLine x={0} stroke="#94a3b8" />
          <Tooltip content={<DicaSensibilidade />} cursor={{ fill: "#f5f7fa" }} />
          <Bar dataKey="n" name="Resultado operacional" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {linhas.map((l) => (
              <Cell key={l.rotulo} fill={l.n < 0 ? NEGATIVO : SERIE_1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </>
  );
}

export interface PontoCusto {
  data: string;
  dataTexto: string;
  aquisicao: string | null;
  reposicao: string | null;
  aquisicaoTexto: string;
  reposicaoTexto: string;
}

function DicaCusto({ active, payload }: { active?: boolean; payload?: Array<{ payload: PontoCusto }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="rounded-md border border-borda bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold">Vigência a partir de {p.dataTexto}</p>
      <p>Custo de aquisição: {p.aquisicaoTexto}</p>
      <p>Custo de reposição: {p.reposicaoTexto}</p>
    </div>
  );
}

/** Evolução registrada: degraus em cada nova vigência, sem interpolar lacunas. */
export function GraficoEvolucaoCustos({ dados }: { dados: PontoCusto[] }) {
  const linhas = dados.map((d) => ({
    ...d,
    aq: d.aquisicao === null ? null : Number(d.aquisicao),
    rep: d.reposicao === null ? null : Number(d.reposicao),
  }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={linhas} margin={{ left: 8, right: 24, top: 8, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="dataTexto" tick={EIXO} />
        <YAxis tick={EIXO} tickFormatter={reais} width={84} domain={["auto", "auto"]} />
        <Tooltip content={<DicaCusto />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="stepAfter" dataKey="aq" name="Custo de aquisição" stroke={SERIE_1} strokeWidth={2} dot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />
        <Line type="stepAfter" dataKey="rep" name="Custo de reposição" stroke={SERIE_2} strokeWidth={2} dot={{ r: 4 }} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
