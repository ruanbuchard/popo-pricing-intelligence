import { type Decimal, type ValorDecimal, UM, dec } from "./decimal";
import { type ErroCalculo, margemContribuicao } from "./precos";

export interface EntradasDesconto {
  /** Preço de tabela. */
  precoTabela: ValorDecimal;
  /** Desconto como fração do preço de tabela (10% = 0,10). */
  desconto: ValorDecimal;
  custo: ValorDecimal;
  /** Var da condição de pagamento usada na venda (T + V + G da modalidade). */
  percentualVariavel: ValorDecimal;
  /**
   * Var da condição de referência do preço de tabela. Usado para medir a perda
   * de margem. Se omitido, é igual a `percentualVariavel`.
   */
  percentualVariavelTabela?: ValorDecimal;
  /** Limite de desconto do Vendedor (RN-V02), se houver. */
  limiteVendedor?: ValorDecimal;
}

export interface ResultadoDesconto {
  erros: ErroCalculo[];
  precoComDesconto: Decimal | null;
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
  /** true se o Vendedor pode aplicar sozinho (RN-V04 e limite). */
  aprovadoParaVendedor: boolean;
  motivosBloqueio: string[];
}

/** Simula um desconto sobre o preço de tabela (RN-V01 a RN-V05). */
export function simularDesconto(e: EntradasDesconto): ResultadoDesconto {
  const vazio: ResultadoDesconto = {
    erros: [],
    precoComDesconto: null,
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

  const Ptab = dec(e.precoTabela);
  const d = dec(e.desconto);
  const C = dec(e.custo);
  const Var = dec(e.percentualVariavel);
  const VarTab = e.percentualVariavelTabela === undefined ? Var : dec(e.percentualVariavelTabela);

  if (d.lt(0) || d.gte(1)) {
    vazio.erros.push({
      codigo: "DESCONTO_INVALIDO",
      mensagem: "O desconto precisa ser de 0% até menos de 100%.",
    });
    return vazio;
  }
  if (Ptab.lte(0) || C.lte(0)) {
    vazio.erros.push({ codigo: "CUSTO_INVALIDO", mensagem: "Preço de tabela e custo precisam ser maiores que zero." });
    return vazio;
  }
  if (Var.gte(1) || VarTab.gte(1) || Var.lt(0) || VarTab.lt(0)) {
    vazio.erros.push({
      codigo: "VARIAVEIS_EXCEDEM_100",
      mensagem: "O percentual variável precisa estar entre 0% e menos de 100%.",
    });
    return vazio;
  }

  const Pd = Ptab.times(UM.minus(d));
  const MCd = margemContribuicao(Pd, Var, C);
  const MCtab = margemContribuicao(Ptab, VarTab, C);
  const Pec = C.div(UM.minus(Var));

  const r: ResultadoDesconto = {
    ...vazio,
    precoComDesconto: Pd,
    margemContribuicao: MCd,
    margemContribuicaoPercentual: MCd.div(Pd),
    precoEquilibrio: Pec,
    abaixoDoEquilibrio: Pd.lt(Pec),
  };

  if (MCtab.gt(0)) r.perdaMargem = UM.minus(MCd.div(MCtab));
  if (MCd.lte(0)) {
    r.impossivelCompensar = true;
  } else if (MCtab.gt(0)) {
    r.volumeAdicional = MCtab.div(MCd).minus(1);
  }

  if (r.abaixoDoEquilibrio) {
    r.motivosBloqueio.push("Preço abaixo do equilíbrio da contribuição: precisa de aprovação do Gestor.");
  }
  if (e.limiteVendedor !== undefined && d.gt(dec(e.limiteVendedor))) {
    r.motivosBloqueio.push("Desconto acima do limite do Vendedor.");
  }
  r.aprovadoParaVendedor = r.motivosBloqueio.length === 0;
  return r;
}
