import { type Decimal, UM, lerDecimal, valorCobrado } from "./decimal";
import type { ErroCalculo } from "./erros";
import { margemContribuicao } from "./precos";

export interface EntradasDesconto {
  /** Preço de tabela (pressupõe a devolução da bateria usada). */
  precoTabela: string;
  /** Desconto como fração do preço de tabela ("0.10" = 10%). */
  desconto: string;
  custo: string;
  /** Var da condição de pagamento usada na venda (T + V + G da modalidade). */
  percentualVariavel: string;
  /**
   * Var da condição de referência do preço de tabela, para medir a perda de
   * margem. Se omitido, é igual a `percentualVariavel`.
   */
  percentualVariavelTabela?: string;
  /**
   * Limite de desconto do Vendedor (RN-V02). Obrigatório: `null` significa
   * "não configurado", e então o Vendedor NÃO pode aplicar desconto (AUD-04).
   */
  limiteVendedor: string | null;
}

export interface ResultadoDesconto {
  erros: ErroCalculo[];
  /** Preço com desconto exato: Ptab × (1 − d). */
  precoComDesconto: Decimal | null;
  /** Preço efetivamente cobrado, em centavos. As margens usam este valor. */
  precoCobrado: Decimal | null;
  margemContribuicao: Decimal | null;
  margemContribuicaoPercentual: Decimal | null;
  /** Fração da margem de contribuição de tabela perdida com o desconto. */
  perdaMargem: Decimal | null;
  /** Volume adicional para manter a contribuição total: MCtab / MCd − 1. */
  volumeAdicional: Decimal | null;
  /** true quando nenhum volume compensa (margem com desconto ≤ 0). */
  impossivelCompensar: boolean;
  precoEquilibrio: Decimal | null;
  abaixoDoEquilibrio: boolean;
  /** true se o Vendedor pode aplicar sozinho (RN-V04, limite configurado e respeitado). */
  aprovadoParaVendedor: boolean;
  motivosBloqueio: string[];
}

/** Simula um desconto sobre o preço de tabela (RN-V01 a RN-V05). */
export function simularDesconto(e: EntradasDesconto): ResultadoDesconto {
  const r: ResultadoDesconto = {
    erros: [],
    precoComDesconto: null,
    precoCobrado: null,
    margemContribuicao: null,
    margemContribuicaoPercentual: null,
    perdaMargem: null,
    volumeAdicional: null,
    impossivelCompensar: false,
    precoEquilibrio: null,
    abaixoDoEquilibrio: false,
    aprovadoParaVendedor: false,
    motivosBloqueio: [],
  };

  const campos = {
    "Preço de tabela": e.precoTabela,
    Desconto: e.desconto,
    Custo: e.custo,
    "Percentual variável": e.percentualVariavel,
    "Percentual variável de tabela": e.percentualVariavelTabela ?? e.percentualVariavel,
    ...(e.limiteVendedor === null ? {} : { "Limite do Vendedor": e.limiteVendedor }),
  };
  const v: Record<string, Decimal> = {};
  for (const [nome, valor] of Object.entries(campos)) {
    const l = lerDecimal(valor);
    if (!l.ok) r.erros.push({ codigo: "VALOR_INVALIDO", mensagem: `${nome}: ${l.motivo}.` });
    else v[nome] = l.valor;
  }
  if (r.erros.length > 0) return r;

  const Ptab = v["Preço de tabela"]!;
  const d = v["Desconto"]!;
  const C = v["Custo"]!;
  const Var = v["Percentual variável"]!;
  const VarTab = v["Percentual variável de tabela"]!;
  const limite = v["Limite do Vendedor"];

  if (d.lt(0) || d.gte(1)) {
    r.erros.push({ codigo: "DESCONTO_INVALIDO", mensagem: "O desconto precisa ser de 0% até menos de 100%." });
  }
  if (Ptab.lte(0) || C.lte(0)) {
    r.erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "Preço de tabela e custo precisam ser maiores que zero." });
  }
  if (Var.lt(0) || Var.gte(1) || VarTab.lt(0) || VarTab.gte(1)) {
    r.erros.push({
      codigo: "VARIAVEIS_EXCEDEM_100",
      mensagem: "O percentual variável precisa estar entre 0% e menos de 100%.",
    });
  }
  if (limite !== undefined && (limite.lt(0) || limite.gte(1))) {
    r.erros.push({ codigo: "PERCENTUAL_INVALIDO", mensagem: "O limite do Vendedor precisa estar entre 0% e menos de 100%." });
  }
  if (r.erros.length > 0) return r;

  const Pd = Ptab.times(UM.minus(d));
  const cobrado = valorCobrado(Pd);
  const MCd = margemContribuicao(cobrado, Var, C);
  const MCtab = margemContribuicao(Ptab, VarTab, C);
  const Pec = C.div(UM.minus(Var));

  r.precoComDesconto = Pd;
  r.precoCobrado = cobrado;
  r.margemContribuicao = MCd;
  r.margemContribuicaoPercentual = MCd.div(cobrado);
  r.precoEquilibrio = Pec;
  r.abaixoDoEquilibrio = cobrado.lt(Pec);

  if (MCtab.gt(0)) r.perdaMargem = UM.minus(MCd.div(MCtab));
  if (MCd.lte(0)) r.impossivelCompensar = true;
  else if (MCtab.gt(0)) r.volumeAdicional = MCtab.div(MCd).minus(1);

  if (r.abaixoDoEquilibrio) {
    r.motivosBloqueio.push("Preço abaixo do equilíbrio da contribuição: precisa de aprovação do Gestor.");
  }
  if (limite === undefined) {
    if (!d.isZero()) r.motivosBloqueio.push("Limite de desconto do Vendedor não configurado: só o Gestor aprova.");
  } else if (d.gt(limite)) {
    r.motivosBloqueio.push("Desconto acima do limite do Vendedor.");
  }
  r.aprovadoParaVendedor = r.motivosBloqueio.length === 0;
  return r;
}
