/**
 * UX-3: régua visual de preços e composição do preço.
 * Só reorganiza valores que o motor já calculou (Decimal.js). Nenhuma fórmula nova:
 * a composição decompõe o preço nas parcelas que as fórmulas do motor já usam
 * (custo, T×P, V×P, G×P, F×P) e confere o resultado com o do motor.
 */
import { Decimal } from "@/modules/pricing-engine";
import type { ClassificacaoPreco } from "@/modules/pricing-engine";

export type ChaveRegua = "atual" | "cobertura" | "equilibrio" | "alvo";
export type TomRegua = "negativo" | "atencao" | "positivo" | "neutro";

export const ROTULO_REGUA: Record<ChaveRegua, string> = {
  atual: "Preço atual",
  cobertura: "Preço de cobertura",
  equilibrio: "Equilíbrio operacional estimado",
  alvo: "Preço-alvo",
};

export interface MarcadorRegua {
  chaves: ChaveRegua[];
  valor: string;
  /** 0 a 100, só para desenho. */
  posicao: number;
  foraDaEscala: "abaixo" | "acima" | null;
}

export type Regua =
  | { suficiente: false; motivo: string; avisos: string[] }
  | {
      suficiente: true;
      marcadores: MarcadorRegua[];
      faixas: Array<{ de: number; ate: number; rotulo: string }> | null;
      tomAtual: TomRegua;
      conclusao: boolean;
      avisos: string[];
    };

const TOM_CLASSIFICACAO: Record<ClassificacaoPreco, TomRegua> = {
  atinge_meta: "positivo",
  abaixo_meta: "atencao",
  contribuicao_insuficiente: "negativo",
  contribuicao_nula: "negativo",
  contribuicao_negativa: "negativo",
  dados_insuficientes: "neutro",
};

function ler(v: string | null | undefined): Decimal | "ausente" | "invalido" {
  if (v === null || v === undefined || v.trim() === "") return "ausente";
  try {
    const d = new Decimal(v);
    if (!d.isFinite() || d.lte(0)) return "invalido";
    return d;
  } catch {
    return "invalido";
  }
}

const EXTREMO = 3;

export function montarRegua(valores: Record<ChaveRegua, string | null>, classificacao: ClassificacaoPreco): Regua {
  const avisos: string[] = [];
  const validos = new Map<ChaveRegua, Decimal>();
  for (const k of Object.keys(ROTULO_REGUA) as ChaveRegua[]) {
    const r = ler(valores[k]);
    if (r === "ausente") avisos.push(`${ROTULO_REGUA[k]}: sem valor calculado.`);
    else if (r === "invalido") avisos.push(`${ROTULO_REGUA[k]}: valor inválido (zero, negativo ou não numérico), fora da régua.`);
    else validos.set(k, r);
  }
  const atual = validos.get("atual");
  const refs = [...validos.entries()].filter(([k]) => k !== "atual");
  if (!atual) return { suficiente: false, motivo: "Sem preço atual válido: não há o que posicionar na régua.", avisos };
  if (refs.length === 0) return { suficiente: false, motivo: "Nenhuma referência de preço calculável: faltam dados para comparar.", avisos };

  const refMin = Decimal.min(...refs.map(([, v]) => v));
  const refMax = Decimal.max(...refs.map(([, v]) => v));
  let fora: MarcadorRegua["foraDaEscala"] = null;
  if (atual.gt(refMax.times(EXTREMO))) fora = "acima";
  else if (atual.lt(refMin.div(EXTREMO))) fora = "abaixo";
  if (fora) avisos.push(`Preço atual muito ${fora === "acima" ? "acima" : "abaixo"} das referências: aparece na borda da régua.`);

  const escala = fora ? refs.map(([, v]) => v) : [...refs.map(([, v]) => v), atual];
  let lo = Decimal.min(...escala);
  let hi = Decimal.max(...escala);
  if (hi.eq(lo)) {
    lo = lo.times(0.95);
    hi = hi.times(1.05);
  }
  const folga = hi.minus(lo).times(0.1);
  lo = Decimal.max(0, lo.minus(folga));
  hi = hi.plus(folga);
  const pos = (v: Decimal) => Decimal.min(100, Decimal.max(0, v.minus(lo).div(hi.minus(lo)).times(100))).toDecimalPlaces(2).toNumber();

  const grupos = new Map<string, MarcadorRegua>();
  for (const [k, v] of validos) {
    const chave = v.toFixed(2);
    const atualFora = k === "atual" && fora;
    const id = atualFora ? `fora-${chave}` : chave;
    const g = grupos.get(id);
    if (g) g.chaves.push(k);
    else grupos.set(id, { chaves: [k], valor: v.toFixed(), posicao: atualFora ? (fora === "acima" ? 100 : 0) : pos(v), foraDaEscala: atualFora ? fora : null });
  }
  const marcadores = [...grupos.values()].sort((a, b) => a.posicao - b.posicao);
  if (marcadores.some((m) => m.chaves.length > 1)) avisos.push("Há referências com o mesmo valor: aparecem juntas no mesmo ponto.");

  const c = validos.get("cobertura");
  const e = validos.get("equilibrio");
  const a = validos.get("alvo");
  let faixas: Array<{ de: number; ate: number; rotulo: string }> | null = null;
  if (c && e && a) {
    if (c.lte(e) && e.lte(a)) {
      faixas = [
        { de: 0, ate: pos(c), rotulo: "Não cobre custo e despesas variáveis" },
        { de: pos(c), ate: pos(e), rotulo: "Cobre os variáveis, não o rateio das fixas" },
        { de: pos(e), ate: pos(a), rotulo: "Cobre o equilíbrio, abaixo da meta" },
        { de: pos(a), ate: 100, rotulo: "Atinge a meta" },
      ];
    } else {
      avisos.push("As referências não estão na ordem esperada (cobertura ≤ equilíbrio ≤ alvo): faixas não exibidas. Verifique os parâmetros.");
    }
  }

  const conclusao = classificacao !== "dados_insuficientes" && validos.size === 4;
  return { suficiente: true, marcadores, faixas, tomAtual: conclusao ? TOM_CLASSIFICACAO[classificacao] : "neutro", conclusao, avisos };
}

// ------------------------------------------------------------------ composição do preço

export interface ParcelaComposicao {
  chave: "custo" | "tributos" | "despesasVariaveis" | "taxaRecebimento" | "rateioFixas" | "resultado";
  rotulo: string;
  valor: string;
  percentualPreco: string;
}

export type Composicao =
  | { calculada: false; faltantes: string[] }
  | { calculada: true; preco: string; parcelas: ParcelaComposicao[]; confereComMotor: boolean };

/** Decompõe P = C + T×P + V×P + G×P + F×P + resultado operacional estimado. */
export function composicaoPreco(
  entrada: { preco: string | null; custo: string | null; tributos: string | null; despesasVariaveis: string | null; taxaRecebimento: string | null; rateioFixas: string | null },
  resultadoMotor: string | null,
): Composicao {
  const nomes: Record<keyof typeof entrada, string> = {
    preco: "preço atual",
    custo: "custo",
    tributos: "tributos sobre a venda",
    despesasVariaveis: "despesas variáveis",
    taxaRecebimento: "taxa de recebimento",
    rateioFixas: "rateio estimado das despesas fixas",
  };
  const faltantes = (Object.keys(entrada) as Array<keyof typeof entrada>).filter((k) => entrada[k] === null).map((k) => nomes[k]);
  if (faltantes.length) return { calculada: false, faltantes };
  const P = new Decimal(entrada.preco!);
  if (P.lte(0)) return { calculada: false, faltantes: ["preço atual válido"] };
  const C = new Decimal(entrada.custo!);
  const partes: Array<[ParcelaComposicao["chave"], string, Decimal]> = [
    ["custo", "Custo da bateria", C],
    ["tributos", "Tributos sobre a venda", P.times(entrada.tributos!)],
    ["despesasVariaveis", "Despesas variáveis", P.times(entrada.despesasVariaveis!)],
    ["taxaRecebimento", "Taxa de recebimento", P.times(entrada.taxaRecebimento!)],
    ["rateioFixas", "Rateio estimado das despesas fixas", P.times(entrada.rateioFixas!)],
  ];
  const resultado = partes.reduce((s, [, , v]) => s.minus(v), P);
  const parcelas = [...partes, ["resultado", "Resultado operacional estimado por unidade", resultado] as [ParcelaComposicao["chave"], string, Decimal]].map(([chave, rotulo, v]) => ({
    chave,
    rotulo,
    valor: v.toFixed(),
    percentualPreco: v.div(P).toFixed(),
  }));
  return { calculada: true, preco: P.toFixed(), parcelas, confereComMotor: resultadoMotor !== null && resultado.eq(resultadoMotor) };
}
