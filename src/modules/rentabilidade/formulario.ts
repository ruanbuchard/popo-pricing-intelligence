/**
 * Fase 11: leitura e validação dos formulários de capital operacional e de investimentos.
 * Código puro. Valores saem como texto decimal; percentuais digitados (10,5) viram fração.
 * Em branco nunca vira zero: exige qualidade "pendente".
 */
import { Decimal } from "@/modules/pricing-engine";
import { lerNumeroBR } from "@/modules/cadastros/validacao";
import { CAMPOS_CAPITAL, CATEGORIAS } from "./campos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = ["ficticia", "estimada", "confirmada", "pendente"];
const texto = (f: FormData, n: string) => {
  const v = f.get(n);
  return typeof v === "string" ? v.trim() : "";
};

function qualidade(form: FormData, dados: Record<string, string | number | null>, erros: Record<string, string>) {
  const status = texto(form, "status_dado");
  if (!STATUS.includes(status)) erros.status_dado = "Escolha a qualidade do dado.";
  dados.status_dado = status;
  const origem = texto(form, "origem");
  if (origem.length < 2 || origem.length > 200) erros.origem = "Informe a origem (2 a 200 caracteres).";
  dados.origem = origem;
  const data = texto(form, "data_referencia");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) erros.data_referencia = "Informe a data de referência.";
  dados.data_referencia = data;
  const resp = texto(form, "responsavel");
  if (resp.length < 2 || resp.length > 120) erros.responsavel = "Informe o responsável.";
  dados.responsavel = resp;
  return status;
}

function dinheiro(form: FormData, nome: string, erros: Record<string, string>, positivo = false): string | null {
  const l = lerNumeroBR(texto(form, nome));
  if (!l.ok) {
    erros[nome] = "Valor inválido. Use o formato 1.234,56.";
    return null;
  }
  if (l.valor !== null && (positivo ? new Decimal(l.valor).lte(0) : new Decimal(l.valor).lt(0))) erros[nome] = positivo ? "O valor precisa ser maior que zero." : "O valor não pode ser negativo.";
  return l.valor;
}

export type Leitura = { ok: true; id: string | null; dados: Record<string, string | number | null>; fluxos?: Array<{ periodo: number; beneficio: string; custo: string }> } | { ok: false; erros: Record<string, string> };

export function lerFormularioCapital(form: FormData): Leitura {
  const erros: Record<string, string> = {};
  const id = texto(form, "id");
  if (id && !UUID.test(id)) erros.id = "Registro inválido.";
  const dados: Record<string, string | number | null> = {};
  const modo = texto(form, "modo");
  if (modo !== "consolidado" && modo !== "detalhado") erros.modo = "Escolha o modo.";
  if (!id) {
    const comp = texto(form, "competencia");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(comp)) erros.competencia = "Informe o mês de referência.";
    dados.competencia = `${comp}-01`;
    const momento = texto(form, "momento");
    if (!["inicio", "fim", "referencia"].includes(momento)) erros.momento = "Escolha a posição.";
    dados.momento = momento;
    dados.modo = modo;
    dados.segmento = "baterias";
  }
  const criterio = texto(form, "criterio_avaliacao");
  if (criterio.length < 2 || criterio.length > 300) erros.criterio_avaliacao = "Descreva o critério de avaliação (2 a 300 caracteres).";
  dados.criterio_avaliacao = criterio;
  let vazio = false;
  if (modo === "consolidado") {
    dados.capital_consolidado = dinheiro(form, "capital_consolidado", erros, true);
    vazio = dados.capital_consolidado === null;
  } else if (modo === "detalhado") {
    for (const c of CAMPOS_CAPITAL) {
      dados[c.coluna] = dinheiro(form, c.coluna, erros);
      if (dados[c.coluna] === null) vazio = true;
    }
  }
  const status = qualidade(form, dados, erros);
  if (vazio && status !== "pendente" && !erros.status_dado) erros.status_dado = "Com algum valor em branco, a qualidade precisa ser Pendente: valor ausente nunca vira zero.";
  const obs = texto(form, "observacoes");
  if (obs.length > 1000) erros.observacoes = "Use no máximo 1.000 caracteres.";
  dados.observacoes = obs || null;
  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, id: id || null, dados };
}

export function lerFormularioInvestimento(form: FormData): Leitura {
  const erros: Record<string, string> = {};
  const id = texto(form, "id");
  if (id && !UUID.test(id)) erros.id = "Registro inválido.";
  const dados: Record<string, string | number | null> = { id: id || null };
  const modoFluxo = texto(form, "modo_fluxo");
  if (modoFluxo !== "constante" && modoFluxo !== "variavel") erros.modo_fluxo = "Escolha o tipo de fluxo.";
  if (!id) {
    const codigo = texto(form, "codigo").toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(codigo)) erros.codigo = "Use de 2 a 20 letras maiúsculas, números, hífen ou sublinhado.";
    dados.codigo = codigo;
    dados.modo_fluxo = modoFluxo;
  }
  const nome = texto(form, "nome");
  if (nome.length < 2 || nome.length > 80) erros.nome = "Use de 2 a 80 caracteres.";
  dados.nome = nome;
  const categoria = texto(form, "categoria");
  if (!Object.keys(CATEGORIAS).includes(categoria)) erros.categoria = "Escolha a categoria.";
  dados.categoria = categoria;
  const desc = texto(form, "descricao");
  if (desc.length > 1000) erros.descricao = "Use no máximo 1.000 caracteres.";
  dados.descricao = desc || null;
  dados.investimento_inicial = dinheiro(form, "investimento_inicial", erros, true);
  dados.capital_giro_adicional = dinheiro(form, "capital_giro_adicional", erros) ?? "0";
  dados.valor_residual = dinheiro(form, "valor_residual", erros) ?? "0";
  const inicio = texto(form, "data_inicio");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) erros.data_inicio = "Informe a data de início.";
  dados.data_inicio = inicio;
  const hz = texto(form, "horizonte");
  const horizonte = /^\d{1,3}$/.test(hz) ? Number.parseInt(hz, 10) : NaN;
  if (!(horizonte >= 1 && horizonte <= 120)) erros.horizonte = "Use um horizonte de 1 a 120 períodos.";
  dados.horizonte = Number.isNaN(horizonte) ? null : horizonte;
  const per = texto(form, "periodicidade");
  if (per !== "mensal" && per !== "anual") erros.periodicidade = "Escolha a periodicidade dos fluxos.";
  dados.periodicidade = per;
  const tma = lerNumeroBR(texto(form, "tma"));
  if (!tma.ok) erros.tma = "Taxa inválida.";
  else if (tma.valor !== null && new Decimal(tma.valor).lte(-100)) erros.tma = "A taxa precisa ser maior que −100%.";
  dados.tma = tma.ok && tma.valor !== null ? new Decimal(tma.valor).div(100).toFixed() : null;
  const tper = texto(form, "tma_periodicidade");
  if (tper !== "mensal" && tper !== "anual") erros.tma_periodicidade = "Escolha a periodicidade da taxa.";
  dados.tma_periodicidade = tper;
  const prem = texto(form, "premissas");
  if (prem.length > 2000) erros.premissas = "Use no máximo 2.000 caracteres.";
  dados.premissas = prem || null;

  let vazio = dados.investimento_inicial === null;
  const fluxos: Array<{ periodo: number; beneficio: string; custo: string }> = [];
  if (modoFluxo === "constante") {
    dados.beneficio_constante = dinheiro(form, "beneficio_constante", erros);
    dados.custo_constante = dinheiro(form, "custo_constante", erros);
    if (dados.beneficio_constante === null || dados.custo_constante === null) vazio = true;
  } else if (modoFluxo === "variavel") {
    dados.beneficio_constante = null;
    dados.custo_constante = null;
    if (horizonte >= 1 && horizonte <= 120) {
      for (let p = 1; p <= horizonte; p++) {
        const b = dinheiro(form, `b_${p}`, erros);
        const c = dinheiro(form, `c_${p}`, erros);
        if (b === null || c === null) {
          if (!erros[`b_${p}`] && !erros[`c_${p}`]) erros[`b_${p}`] = `Informe benefício e custo do período ${p} (use 0 quando não houver).`;
          continue;
        }
        fluxos.push({ periodo: p, beneficio: b, custo: c });
      }
    }
  }
  const status = qualidade(form, dados, erros);
  if (vazio && status !== "pendente" && !erros.status_dado) erros.status_dado = "Com algum valor em branco, a qualidade precisa ser Pendente: valor ausente nunca vira zero.";
  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, id: id || null, dados, fluxos };
}
