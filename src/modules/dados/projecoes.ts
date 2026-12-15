/**
 * Leitura das projeções de resultado (Fase 10) com a sessão do usuário (RLS).
 * Monta a entrada do motor sem calcular nada: os números oficiais saem do motor.
 * Cada valor carrega a sua origem (projeção informada, tabela vigente, custo vigente...).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type Dado,
  type EntradaProjecao,
  type ModalidadeProjecao,
  type ValorComOrigem,
  dadoPendente,
  somarComponentes,
} from "@/modules/pricing-engine";
import { paraDadoSeguro, selecionarComTexto } from "./numerico";
import { custoVigente, ler, vigenteEm } from "./parametros";

type Linha = Record<string, unknown>;

export interface ProjecaoResumo {
  id: string;
  codigo: string;
  nome: string;
  competencia: string;
  modo: "consolidado" | "composicao";
  statusDado: string;
  observacoes: string | null;
}

export interface ItemProjecaoDetalhe {
  codigo: string;
  descricao: string;
  quantidade: string;
  desconto: string;
  precoInformado: boolean;
  custoInformado: boolean;
}

export interface ProjecaoCarregada {
  projecao: ProjecaoResumo;
  entrada: EntradaProjecao;
  itens: ItemProjecaoDetalhe[];
  modalidades: { codigo: string; nome: string; participacao: string }[];
  /** Critério das despesas fixas usadas (segmento de baterias). */
  criterioDespesasFixas: string;
}

const COLUNAS_AGREGADAS = ["receita_bruta", "descontos", "tributos", "cmv", "despesas_variaveis", "taxas_financeiras", "despesas_fixas"] as const;

function resumo(l: Linha): ProjecaoResumo {
  return {
    id: String(l.id),
    codigo: String(l.codigo),
    nome: String(l.nome),
    competencia: String(l.competencia),
    modo: l.modo === "composicao" ? "composicao" : "consolidado",
    statusDado: String(l.status_dado),
    observacoes: typeof l.observacoes === "string" ? l.observacoes : null,
  };
}

export async function listarProjecoes(client: SupabaseClient): Promise<ProjecaoResumo[]> {
  const linhas = await ler(
    client
      .from("projecoes_resultado")
      .select("id,codigo,nome,competencia,modo,status_dado,observacoes")
      .eq("ativo", true)
      .order("competencia", { ascending: false })
      .order("modo", { ascending: false })
      .order("codigo", { ascending: true }),
  );
  return linhas.map(resumo);
}

const comOrigem = (dado: Dado, origem: string): ValorComOrigem => ({ dado, origem });

export async function carregarProjecao(client: SupabaseClient, id: string): Promise<ProjecaoCarregada> {
  const [p] = await ler(
    client
      .from("projecoes_resultado")
      .select(selecionarComTexto([...COLUNAS_AGREGADAS], ["id", "codigo", "nome", "competencia", "modo", "status_dado", "observacoes"]))
      .eq("id", id)
      .limit(1),
  );
  if (!p) throw new Error("Projeção não encontrada ou sem permissão de leitura");
  const projecao = resumo(p);
  const data = projecao.competencia;
  const colsQ = ["id", "vigencia_inicio", "status_dado"];

  const fixas = await ler(vigenteEm(client.from("despesas_fixas").select(selecionarComTexto(["valor_mensal"], [...colsQ, "eh_financeira"])), data));
  const criterioDespesasFixas =
    "Despesas fixas cadastradas para o segmento de baterias (sem as financeiras, RN-D02). Outras atividades da empresa não entram.";

  if (projecao.modo === "consolidado") {
    const origem = `Informado na projeção ${projecao.codigo}`;
    const val = (c: (typeof COLUNAS_AGREGADAS)[number], rotulo: string): ValorComOrigem =>
      p[c] === null || p[c] === undefined
        ? comOrigem(dadoPendente(`${rotulo} não informado na projeção`), origem)
        : comOrigem(paraDadoSeguro(p[c], p.status_dado, rotulo), origem);
    return {
      projecao,
      entrada: {
        modo: "consolidado",
        receitaBruta: val("receita_bruta", "Receita bruta"),
        descontos: p.descontos === null ? comOrigem({ valor: "0", status: "ficticia" }, `${origem} (sem descontos)`) : val("descontos", "Descontos"),
        tributos: val("tributos", "Tributos"),
        cmv: val("cmv", "CMV"),
        despesasVariaveis: val("despesas_variaveis", "Despesas variáveis"),
        taxasFinanceiras: val("taxas_financeiras", "Taxas financeiras"),
        despesasFixas: val("despesas_fixas", "Despesas fixas"),
      },
      itens: [],
      modalidades: [],
      criterioDespesasFixas: "Valor agregado informado pelo gestor na projeção.",
    };
  }

  const [itens, mods] = await Promise.all([
    ler(
      client
        .from("projecao_itens")
        .select(`${selecionarComTexto(["quantidade", "preco_venda", "desconto", "custo_unitario"], ["produto_id"])},produtos(codigo,marca,modelo)`)
        .eq("projecao_id", id),
    ),
    ler(client.from("projecao_modalidades").select(selecionarComTexto(["participacao"], ["condicao_codigo"])).eq("projecao_id", id)),
  ]);
  const ids = itens.map((i) => String(i.produto_id));
  const codigos = mods.map((m) => String(m.condicao_codigo));
  const [precos, custos, tributos, variaveis, unitarias, condicoes] = await Promise.all([
    ids.length ? ler(vigenteEm(client.from("precos_tabela").select(selecionarComTexto(["preco"], [...colsQ, "produto_id"])).in("produto_id", ids), data)) : [],
    ids.length
      ? ler(client.from("custos_aquisicao").select(selecionarComTexto(["custo_unitario"], [...colsQ, "produto_id", "corrige_id", "criado_em"])).in("produto_id", ids))
      : [],
    ler(vigenteEm(client.from("tributos_venda").select(selecionarComTexto(["taxa"], colsQ)), data)),
    ler(vigenteEm(client.from("despesas_variaveis").select(selecionarComTexto(["taxa"], colsQ)), data)),
    ler(vigenteEm(client.from("despesas_variaveis_unitarias").select(selecionarComTexto(["valor_unitario"], colsQ)), data)),
    codigos.length
      ? ler(vigenteEm(client.from("condicoes_pagamento").select(selecionarComTexto(["taxa_efetiva"], [...colsQ, "codigo", "nome"])).in("codigo", codigos), data))
      : [],
  ]);

  const produto = (i: Linha) => (i.produtos ?? {}) as Linha;
  const itensEntrada = itens.map((i) => {
    const pid = String(i.produto_id);
    const cod = String(produto(i).codigo ?? pid);
    const precoVig = precos.find((x) => x.produto_id === pid);
    const preco =
      i.preco_venda !== null && i.preco_venda !== undefined
        ? comOrigem(paraDadoSeguro(i.preco_venda, p.status_dado, `Preço previsto de ${cod}`), "preço previsto informado")
        : comOrigem(
            precoVig ? paraDadoSeguro(precoVig.preco, precoVig.status_dado, `Preço de ${cod}`) : dadoPendente(`Preço de tabela de ${cod} sem vigência`),
            "preço de tabela vigente",
          );
    const custo =
      i.custo_unitario !== null && i.custo_unitario !== undefined
        ? comOrigem(paraDadoSeguro(i.custo_unitario, p.status_dado, `Custo previsto de ${cod}`), "custo previsto informado")
        : comOrigem(custoVigente(custos.filter((x) => x.produto_id === pid), data, `Custo de aquisição de ${cod}`), "custo efetivo de aquisição vigente");
    return { codigo: cod, quantidade: String(i.quantidade), preco, desconto: String(i.desconto ?? "0"), custo };
  });

  const modalidades: ModalidadeProjecao[] = mods.map((m) => {
    const c = condicoes.find((x) => x.codigo === m.condicao_codigo);
    return {
      codigo: String(m.condicao_codigo),
      nome: c ? String(c.nome) : String(m.condicao_codigo),
      participacao: String(m.participacao),
      taxa: c ? paraDadoSeguro(c.taxa_efetiva, c.status_dado, `Taxa de ${String(m.condicao_codigo)}`) : dadoPendente(`Condição ${String(m.condicao_codigo)} sem vigência`),
    };
  });

  const operacionais = fixas.filter((l) => l.eh_financeira !== true);
  return {
    projecao,
    entrada: {
      modo: "composicao",
      itens: itensEntrada,
      tributosPercentual: comOrigem(somarComponentes(tributos.map((l) => paraDadoSeguro(l.taxa, l.status_dado, "Tributo")), "tributos"), "tributos sobre a venda vigentes"),
      despesasVariaveisPercentual: comOrigem(
        somarComponentes(variaveis.map((l) => paraDadoSeguro(l.taxa, l.status_dado, "Despesa variável")), "despesas variáveis"),
        "despesas variáveis percentuais vigentes",
      ),
      despesasUnitarias: comOrigem(
        unitarias.length
          ? somarComponentes(unitarias.map((l) => paraDadoSeguro(l.valor_unitario, l.status_dado, "Despesa por unidade")), "despesas por unidade")
          : { valor: "0", status: "ficticia" },
        unitarias.length ? "despesas variáveis em reais por unidade vigentes" : "sem despesa variável em reais cadastrada",
      ),
      modalidades,
      despesasFixas: comOrigem(
        somarComponentes(operacionais.map((l) => paraDadoSeguro(l.valor_mensal, l.status_dado, "Despesa fixa")), "despesas fixas"),
        "despesas fixas do segmento vigentes",
      ),
    },
    itens: itens.map((i) => ({
      codigo: String(produto(i).codigo ?? i.produto_id),
      descricao: [produto(i).marca, produto(i).modelo].filter(Boolean).join(" "),
      quantidade: String(i.quantidade),
      desconto: String(i.desconto ?? "0"),
      precoInformado: i.preco_venda !== null && i.preco_venda !== undefined,
      custoInformado: i.custo_unitario !== null && i.custo_unitario !== undefined,
    })),
    modalidades: modalidades.map((m) => ({ codigo: m.codigo, nome: m.nome, participacao: m.participacao })),
    criterioDespesasFixas,
  };
}

export interface RegistroCusto {
  produtoId: string;
  tipo: "aquisicao" | "reposicao";
  vigenciaInicio: string;
  custo: Dado;
}

/** Histórico registrado de custos (aquisição e reposição). Sem preencher lacunas. */
export async function carregarHistoricoCustos(client: SupabaseClient, produtoId: string): Promise<RegistroCusto[]> {
  const cols = ["id", "vigencia_inicio", "status_dado", "corrige_id", "produto_id"];
  const [aq, rep] = await Promise.all([
    ler(client.from("custos_aquisicao").select(selecionarComTexto(["custo_unitario"], cols)).eq("produto_id", produtoId)),
    ler(client.from("custos_reposicao").select(selecionarComTexto(["custo_unitario"], cols)).eq("produto_id", produtoId)),
  ]);
  const montar = (linhas: Linha[], tipo: RegistroCusto["tipo"]): RegistroCusto[] => {
    const corrigidos = new Set(linhas.map((l) => l.corrige_id).filter(Boolean));
    return linhas
      .filter((l) => !corrigidos.has(l.id))
      .map((l) => ({ produtoId, tipo, vigenciaInicio: String(l.vigencia_inicio), custo: paraDadoSeguro(l.custo_unitario, l.status_dado, "Custo") }))
      .sort((a, b) => a.vigenciaInicio.localeCompare(b.vigenciaInicio));
  };
  return [...montar(aq, "aquisicao"), ...montar(rep, "reposicao")];
}

// ---------------------------------------------------------------------------
// Fase 11 (F10-R01): cadastro de projeções
// ---------------------------------------------------------------------------

export interface ProjecaoCadastro extends ProjecaoResumo {
  ativo: boolean;
}

/** Todas as projeções, inclusive arquivadas (para o cadastro). */
export async function listarProjecoesCadastro(client: SupabaseClient): Promise<ProjecaoCadastro[]> {
  const linhas = await ler(
    client
      .from("projecoes_resultado")
      .select("id,codigo,nome,competencia,modo,status_dado,observacoes,ativo")
      .order("ativo", { ascending: false })
      .order("competencia", { ascending: false })
      .order("codigo", { ascending: true }),
  );
  return linhas.map((l) => ({ ...resumo(l), ativo: l.ativo === true }));
}

export interface ProjecaoParaEdicao {
  cabecalho: Record<string, string | null>;
  itens: Array<{ produto_id: string; quantidade: string; preco_venda: string | null; desconto: string; custo_unitario: string | null }>;
  modalidades: Array<{ condicao_codigo: string; participacao: string }>;
}

/** Valores gravados como texto decimal, sem cálculo, para preencher o formulário. */
export async function carregarProjecaoParaEdicao(client: SupabaseClient, id: string): Promise<ProjecaoParaEdicao | null> {
  const [cab] = await ler(
    client
      .from("projecoes_resultado")
      .select(selecionarComTexto([...COLUNAS_AGREGADAS], ["id", "codigo", "nome", "competencia", "modo", "status_dado", "origem", "data_referencia", "responsavel", "observacoes"]))
      .eq("id", id),
  );
  if (!cab) return null;
  const [itens, mods] = await Promise.all([
    ler(client.from("projecao_itens").select(selecionarComTexto(["quantidade", "preco_venda", "desconto", "custo_unitario"], ["produto_id"])).eq("projecao_id", id)),
    ler(client.from("projecao_modalidades").select(selecionarComTexto(["participacao"], ["condicao_codigo"])).eq("projecao_id", id)),
  ]);
  const s = (x: unknown) => (x === null || x === undefined ? null : String(x));
  return {
    cabecalho: Object.fromEntries(Object.entries(cab).map(([k, v]) => [k, s(v)])),
    itens: itens.map((i) => ({
      produto_id: String(i.produto_id),
      quantidade: String(i.quantidade),
      preco_venda: s(i.preco_venda),
      desconto: String(i.desconto ?? "0"),
      custo_unitario: s(i.custo_unitario),
    })),
    modalidades: mods.map((m) => ({ condicao_codigo: String(m.condicao_codigo), participacao: String(m.participacao) })),
  };
}
