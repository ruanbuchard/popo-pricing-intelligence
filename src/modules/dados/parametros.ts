/**
 * REV-04: lê os cadastros vigentes no Supabase e monta entradas válidas do motor.
 * Recebe o cliente da sessão do usuário (chave publicável + cookie), então o RLS
 * decide o que pode ser lido: o Vendedor não recebe custos, despesas nem margens.
 * Nenhum valor financeiro passa por `number`: todas as colunas numéricas vêm como texto.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type BaseCusto,
  type Dado,
  type EntradasPreco,
  calcularPercentualFixo,
  custoComDespesasUnitarias,
  dadoPendente,
  somarComponentes,
} from "@/modules/pricing-engine";
import { paraDadoSeguro, selecionarComTexto } from "./numerico";

type Linha = Record<string, unknown>;

/** Filtro de vigência: começou até a data e não terminou antes dela. */
export function vigenteEm<T extends { lte: (c: string, v: string) => T; or: (f: string) => T }>(q: T, data: string): T {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Data de referência inválida");
  return q.lte("vigencia_inicio", data).or(`vigencia_fim.is.null,vigencia_fim.gte.${data}`);
}

export async function ler(promessa: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Linha[]> {
  const { data, error } = await promessa;
  if (error) throw new Error(`Falha ao ler parâmetros: ${error.message}`);
  return (data ?? []) as Linha[];
}

/** Custo vigente de um produto: maior vigência até a data, ignorando registros já corrigidos. */
export function custoVigente(linhas: readonly Linha[], data: string, campo: string): Dado {
  const corrigidos = new Set(linhas.map((l) => l.corrige_id).filter(Boolean));
  const candidatos = linhas
    .filter((l) => !corrigidos.has(l.id) && String(l.vigencia_inicio) <= data)
    .sort((a, b) =>
      String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)) ||
      String(b.criado_em).localeCompare(String(a.criado_em)),
    );
  const atual = candidatos[0];
  if (!atual) return dadoPendente(`${campo} sem registro vigente`);
  return paraDadoSeguro(atual.custo_unitario, atual.status_dado, campo);
}

export interface Rateio {
  despesasFixas: Dado;
  faturamentoPrevisto: Dado;
  percentual: Dado;
}

/** REV-01: rateio das despesas fixas operacionais pelo faturamento previsto (sempre estimado). */
export function montarRateio(fixas: readonly Linha[], faturamento: readonly Linha[]): Rateio {
  // RN-D02: despesas financeiras ficam fora do preço.
  const operacionais = fixas.filter((l) => l.eh_financeira !== true);
  const despesasFixas = somarComponentes(operacionais.map((l) => paraDadoSeguro(l.valor_mensal, l.status_dado, "Despesa fixa")), "despesas fixas");
  const faturamentoPrevisto = faturamento[0]
    ? paraDadoSeguro(faturamento[0].valor_mensal, faturamento[0].status_dado, "Faturamento previsto")
    : dadoPendente("Faturamento previsto não cadastrado");
  return { despesasFixas, faturamentoPrevisto, percentual: calcularPercentualFixo(despesasFixas, faturamentoPrevisto).percentual };
}

export async function carregarRateio(client: SupabaseClient, data: string): Promise<Rateio> {
  const colsQ = ["id", "vigencia_inicio", "status_dado"];
  const [fixas, faturamento] = await Promise.all([
    ler(vigenteEm(client.from("despesas_fixas").select(selecionarComTexto(["valor_mensal"], [...colsQ, "eh_financeira"])), data)),
    ler(vigenteEm(client.from("faturamento_previsto").select(selecionarComTexto(["valor_mensal"], colsQ)), data)),
  ]);
  return montarRateio(fixas, faturamento);
}

export interface ParametrosProduto {
  dataReferencia: string;
  baseCusto: BaseCusto | null;
  precoTabela: Dado;
  custoAquisicao: Dado;
  custoReposicao: Dado;
  entradasPreco: EntradasPreco;
  /** Limite do Vendedor como texto, ou null se não configurado. */
  limiteVendedor: string | null;
  bateriaUsada: {
    adicionalSemDevolucao: Dado;
    beneficioLiquidoBateriaUsada: Dado;
    percentualVariavelAdicional: Dado;
  };
}

/**
 * Carrega tudo o que o motor precisa para precificar um produto numa data.
 * `codigoCondicao` escolhe a condição de pagamento; sem ele, usa a referência da política.
 */
export async function carregarParametrosProduto(
  client: SupabaseClient,
  produtoId: string,
  data: string,
  codigoCondicao?: string,
): Promise<ParametrosProduto> {
  const [produto] = await ler(client.from("produtos").select("id,categoria_devolucao_id").eq("id", produtoId).limit(1));
  if (!produto) throw new Error("Produto não encontrado ou sem permissão de leitura");

  const colsQ = ["id", "vigencia_inicio", "status_dado"];
  const [aquisicao, reposicao, precos, tributos, variaveis, fixas, faturamento, politicas, unitarias] = await Promise.all([
    ler(client.from("custos_aquisicao").select(selecionarComTexto(["custo_unitario"], [...colsQ, "corrige_id", "criado_em"])).eq("produto_id", produtoId)),
    ler(client.from("custos_reposicao").select(selecionarComTexto(["custo_unitario"], [...colsQ, "corrige_id", "criado_em"])).eq("produto_id", produtoId)),
    ler(vigenteEm(client.from("precos_tabela").select(selecionarComTexto(["preco"], colsQ)).eq("produto_id", produtoId), data)),
    ler(vigenteEm(client.from("tributos_venda").select(selecionarComTexto(["taxa"], colsQ)), data)),
    ler(vigenteEm(client.from("despesas_variaveis").select(selecionarComTexto(["taxa"], colsQ)), data)),
    ler(vigenteEm(client.from("despesas_fixas").select(selecionarComTexto(["valor_mensal"], [...colsQ, "eh_financeira"])), data)),
    ler(vigenteEm(client.from("faturamento_previsto").select(selecionarComTexto(["valor_mensal"], colsQ)), data)),
    ler(
      vigenteEm(
        client
          .from("politicas_preco")
          .select(selecionarComTexto(["margem_desejada", "desconto_maximo_vendedor"], [...colsQ, "base_custo", "condicao_pagamento_referencia"])),
        data,
      ),
    ),
    ler(vigenteEm(client.from("despesas_variaveis_unitarias").select(selecionarComTexto(["valor_unitario"], colsQ)), data)),
  ]);

  const politica = politicas[0];
  const codigo = codigoCondicao ?? (politica?.condicao_pagamento_referencia as string | undefined);
  const condicoes = codigo
    ? await ler(vigenteEm(client.from("condicoes_pagamento").select(selecionarComTexto(["taxa_efetiva"], [...colsQ, "codigo"])).eq("codigo", codigo), data))
    : [];

  const regras = produto.categoria_devolucao_id
    ? await ler(
        vigenteEm(
          client
            .from("regras_bateria_usada")
            .select(selecionarComTexto(["adicional_sem_devolucao", "beneficio_liquido", "percentual_despesas_adicional"], colsQ))
            .eq("categoria_devolucao_id", produto.categoria_devolucao_id as string),
          data,
        ),
      )
    : [];

  const custoAquisicao = custoVigente(aquisicao, data, "Custo de aquisição");
  const custoReposicao = custoVigente(reposicao, data, "Custo de reposição");
  const baseCusto = (politica?.base_custo as BaseCusto | undefined) ?? null;

  const rateio = montarRateio(fixas, faturamento); // REV-01: no máximo "estimada"

  const condicao = condicoes[0]
    ? paraDadoSeguro(condicoes[0].taxa_efetiva, condicoes[0].status_dado, "Condição de pagamento")
    : dadoPendente(codigo ? `Condição ${codigo} sem vigência na data` : "Condição de pagamento não definida");

  const regra = regras[0];
  const limiteBruto = politica?.desconto_maximo_vendedor;

  return {
    dataReferencia: data,
    baseCusto,
    precoTabela: precos[0] ? paraDadoSeguro(precos[0].preco, precos[0].status_dado, "Preço de tabela") : dadoPendente("Preço de tabela sem vigência na data"),
    custoAquisicao,
    custoReposicao,
    entradasPreco: {
      // Fase 10: despesas variáveis em reais por unidade somam-se ao custo (uma única vez).
      // Sem despesa unitária vigente, o custo é o mesmo da v0.9.0.
      custo: custoComDespesasUnitarias(
        baseCusto === "reposicao" ? custoReposicao : baseCusto === "aquisicao" ? custoAquisicao : dadoPendente("Metas de rentabilidade sem base de custo vigente"),
        unitarias.map((l) => paraDadoSeguro(l.valor_unitario, l.status_dado, "Despesa variável por unidade")),
      ),
      tributos: somarComponentes(tributos.map((l) => paraDadoSeguro(l.taxa, l.status_dado, "Tributo")), "tributos"),
      despesasVariaveis: somarComponentes(variaveis.map((l) => paraDadoSeguro(l.taxa, l.status_dado, "Despesa variável")), "despesas variáveis"),
      condicaoPagamento: condicao,
      despesasFixasRateadas: rateio.percentual,
      margemDesejada: politica ? paraDadoSeguro(politica.margem_desejada, politica.status_dado, "Margem operacional desejada") : dadoPendente("Metas de rentabilidade sem vigência na data"),
    },
    limiteVendedor: typeof limiteBruto === "string" ? limiteBruto : null,
    bateriaUsada: regra
      ? {
          adicionalSemDevolucao: paraDadoSeguro(regra.adicional_sem_devolucao, regra.status_dado, "Adicional sem devolução"),
          beneficioLiquidoBateriaUsada: paraDadoSeguro(regra.beneficio_liquido, regra.status_dado, "Benefício líquido"),
          percentualVariavelAdicional: paraDadoSeguro(regra.percentual_despesas_adicional, regra.status_dado, "Despesas sobre o adicional"),
        }
      : {
          adicionalSemDevolucao: dadoPendente("Sem regra de bateria usada vigente para a categoria"),
          beneficioLiquidoBateriaUsada: dadoPendente("Sem regra de bateria usada vigente para a categoria"),
          percentualVariavelAdicional: dadoPendente("Sem regra de bateria usada vigente para a categoria"),
        },
  };
}
