/**
 * Validação no servidor dos formulários de cadastro. Código puro e testável.
 * Números chegam como texto no padrão brasileiro e saem como texto decimal,
 * sem passar por `number` (REV-04). Valor vazio nunca vira zero (RN-Q02).
 */
import { comporCustoEfetivo, Decimal } from "@/modules/pricing-engine";
import { type Campo, type Entidade, STATUS_QUALIDADE, temVigencia } from "./entidades";

export type Resultado =
  | { ok: true; dados: Record<string, string | number | boolean | null> }
  | { ok: false; erros: Record<string, string> };

/**
 * Lê número digitado no padrão brasileiro (F05-R03).
 *
 * Convenção:
 * - vírgula é o separador decimal: "350,00", "0,01", "1,2345";
 * - ponto só é aceito como separador de milhar, em grupos de 3 dígitos:
 *   "1.250,50", "10.000,00", "1.250" (= mil duzentos e cinquenta);
 * - por isso "12.5" e "1.25" são recusados: no padrão brasileiro o ponto não
 *   separa decimais, e aceitar os dois sentidos tornaria "1.250" ambíguo;
 * - "R$", "%" e espaços nas pontas são ignorados; sinal de menos é lido aqui
 *   e recusado depois, na validação de cada campo;
 * - vazio devolve null (dado ausente), nunca zero.
 *
 * O resultado é texto decimal (via Decimal.js); nada passa por `number`.
 */
export function lerNumeroBR(entrada: string): { ok: true; valor: string | null } | { ok: false } {
  const t = entrada.trim().replace(/^R\$\s*/, "").replace(/\s*%$/, "").trim();
  if (t === "") return { ok: true, valor: null };
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(t)) return { ok: false };
  return { ok: true, valor: new Decimal(t.replace(/\./g, "").replace(",", ".")).toFixed() };
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function texto(form: FormData, nome: string): string {
  const v = form.get(nome);
  return typeof v === "string" ? v.trim() : "";
}

function validarCampo(c: Campo, bruto: string, erros: Record<string, string>): string | number | boolean | null | undefined {
  if (bruto === "") return null;
  switch (c.tipo) {
    case "texto":
    case "textoLongo":
      if (bruto.length > (c.max ?? 200)) erros[c.nome] = `Use no máximo ${c.max ?? 200} caracteres.`;
      else if (c.obrigatorio && bruto.length < 2) erros[c.nome] = "Use pelo menos 2 caracteres.";
      return bruto;
    case "codigo": {
      const v = bruto.toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(v)) erros[c.nome] = "Use de 2 a 20 letras maiúsculas, números, hífen ou sublinhado.";
      return v;
    }
    case "data":
      if (!DATA.test(bruto) || Number.isNaN(Date.parse(bruto))) erros[c.nome] = "Data inválida.";
      return bruto;
    case "inteiro":
      if (!/^\d{1,4}$/.test(bruto)) erros[c.nome] = "Informe um número inteiro.";
      return Number.parseInt(bruto, 10);
    case "opcoes":
      if (!c.opcoes?.some((o) => o.valor === bruto)) erros[c.nome] = "Escolha uma opção da lista.";
      return bruto === "true" ? true : bruto === "false" ? false : bruto;
    case "referencia":
      if (!UUID.test(bruto)) erros[c.nome] = "Escolha um item da lista.";
      return bruto;
    case "moeda":
    case "decimal":
    case "percentual": {
      const n = lerNumeroBR(bruto);
      if (!n.ok || n.valor === null) {
        erros[c.nome] = "Número inválido. Use vírgula para decimais, como 1.234,56.";
        return null;
      }
      let d = new Decimal(n.valor);
      if (c.tipo === "percentual") {
        d = d.div(100);
        if (d.decimalPlaces() > 6) erros[c.nome] = "Use no máximo 4 casas decimais no percentual.";
        if (c.minimo && d.lt(c.minimo)) erros[c.nome] = "O percentual não pode ser negativo.";
        if (c.maximoExclusivo && d.gte(c.maximoExclusivo)) erros[c.nome] = "O percentual precisa ser menor que 100%.";
        return d.toFixed();
      }
      const casas = c.casas ?? 2;
      if (d.decimalPlaces() > casas) erros[c.nome] = `Use no máximo ${casas} casas decimais.`;
      if (d.isNegative()) erros[c.nome] = "O valor não pode ser negativo.";
      if (d.abs().gte(c.tipo === "moeda" ? "10000000000" : "1000000")) erros[c.nome] = "Valor acima do limite permitido.";
      return d.toFixed();
    }
  }
}

/** Valida os campos de um registro novo. */
export function validarCriacao(e: Entidade, form: FormData): Resultado {
  const erros: Record<string, string> = {};
  const dados: Record<string, string | number | boolean | null> = {};
  const status = e.qualidade ? texto(form, "status_dado") : "";
  const pendente = status === "pendente";

  for (const c of e.campos) {
    const bruto = texto(form, c.nome);
    const valor = validarCampo(c, bruto, erros);
    if (c.valorFinanceiro) {
      if (pendente && bruto !== "") erros[c.nome] = "Dado pendente fica sem valor. Apague o valor ou mude o status.";
      if (!pendente && bruto === "") erros[c.nome] = "Informe o valor ou marque o status como Pendente (nunca vira zero).";
    } else if (c.obrigatorio && bruto === "") {
      erros[c.nome] = "Campo obrigatório.";
    }
    dados[c.nome] = valor ?? null;
  }

  if (e.qualidade) {
    if (!STATUS_QUALIDADE.some((s) => s.valor === status)) erros.status_dado = "Escolha o status de qualidade.";
    dados.status_dado = status;
    const origem = texto(form, "origem");
    if (origem.length < 2 || origem.length > 200) erros.origem = "Informe a origem do dado (2 a 200 caracteres).";
    dados.origem = origem;
    const ref = texto(form, "data_referencia");
    if (!DATA.test(ref)) erros.data_referencia = "Informe a data de referência.";
    dados.data_referencia = ref;
    const resp = texto(form, "responsavel");
    if (resp.length < 2 || resp.length > 120) erros.responsavel = "Informe o responsável (2 a 120 caracteres).";
    dados.responsavel = resp;
    const obs = texto(form, "observacoes");
    if (obs.length > 1000) erros.observacoes = "Use no máximo 1000 caracteres.";
    dados.observacoes = obs || null;
  }

  if (temVigencia(e)) {
    const inicio = texto(form, "vigencia_inicio");
    if (!DATA.test(inicio)) erros.vigencia_inicio = "Informe o início da vigência.";
    dados.vigencia_inicio = inicio;
    if (e.modo === "vigencia") {
      const fim = texto(form, "vigencia_fim");
      if (fim !== "" && !DATA.test(fim)) erros.vigencia_fim = "Data inválida.";
      else if (fim !== "" && fim < inicio) erros.vigencia_fim = "O fim não pode ser antes do início.";
      dados.vigencia_fim = fim || null;
    }
    if (e.modo === "historico") {
      const corrige = texto(form, "corrige_id");
      if (corrige !== "" && !UUID.test(corrige)) erros.corrige_id = "Registro corrigido inválido.";
      dados.corrige_id = corrige || null;
    }
  }

  if (e.chave === "custos_aquisicao") validarComposicaoCusto(e, form, dados, erros, pendente);

  if (e.chave === "condicoes_pagamento" && dados.modalidade !== "credito_parcelado" && dados.parcelas !== 1) {
    erros.parcelas = "Só o crédito parcelado tem mais de 1 parcela.";
  }
  if (e.chave === "condicoes_pagamento" && dados.modalidade === "credito_parcelado" && typeof dados.parcelas === "number" && dados.parcelas < 2) {
    erros.parcelas = "Crédito parcelado precisa de 2 ou mais parcelas.";
  }

  return Object.keys(erros).length > 0 ? { ok: false, erros } : { ok: true, dados };
}

/**
 * Custo efetivo detalhado (Fase 10): componentes opcionais. Com componentes, o
 * custo unitário é a soma calculada pelo motor; informado junto, precisa bater
 * (evita contar o mesmo valor duas vezes). Sem componentes, vale o consolidado.
 */
function validarComposicaoCusto(
  e: Entidade,
  form: FormData,
  dados: Record<string, string | number | boolean | null>,
  erros: Record<string, string>,
  pendente: boolean,
): void {
  const componentes = e.campos.filter((c) => c.componenteCusto);
  const preenchidos = componentes.filter((c) => dados[c.nome] !== null);
  if (preenchidos.length === 0) return;
  if (pendente) {
    for (const c of preenchidos) erros[c.nome] = "Custo pendente fica sem componentes. Apague o valor ou mude o status.";
    return;
  }
  if (componentes.some((c) => erros[c.nome])) return;
  const v = (n: string) => (dados[n] as string | null) ?? null;
  const r = comporCustoEfetivo({
    valorMercadoria: v("valor_mercadoria") ?? "",
    frete: v("frete"),
    seguro: v("seguro"),
    tributosNaoRecuperaveis: v("tributos_nao_recuperaveis"),
    outrasDespesas: v("outras_despesas_aquisicao"),
    descontoFornecedor: v("desconto_fornecedor"),
    bonificacao: v("bonificacao"),
    creditosRecuperaveis: v("creditos_recuperaveis"),
  });
  if (r.custoEfetivo === null) {
    erros.valor_mercadoria = r.erros[0]?.mensagem ?? "Componentes do custo inválidos.";
    return;
  }
  const informado = texto(form, "custo_unitario");
  if (informado === "") {
    delete erros.custo_unitario;
    dados.custo_unitario = r.custoEfetivo.toFixed();
  } else if (typeof dados.custo_unitario === "string" && !new Decimal(dados.custo_unitario).eq(r.custoEfetivo)) {
    erros.custo_unitario = `A soma dos componentes dá ${r.custoEfetivo.toFixed(2).replace(".", ",")}. Deixe o custo vazio para usar a soma, ou corrija os componentes.`;
  }
}

/** Valida a edição de um cadastro (só campos editáveis). */
export function validarEdicao(e: Entidade, form: FormData): Resultado {
  const erros: Record<string, string> = {};
  const dados: Record<string, string | number | boolean | null> = {};
  for (const c of e.campos.filter((x) => x.editavel)) {
    const bruto = texto(form, c.nome);
    if (c.obrigatorio && bruto === "") erros[c.nome] = "Campo obrigatório.";
    dados[c.nome] = validarCampo(c, bruto, erros) ?? null;
  }
  return Object.keys(erros).length > 0 ? { ok: false, erros } : { ok: true, dados };
}

/** Encerramento de vigência: única alteração permitida em parâmetros financeiros. */
export function validarEncerramento(form: FormData, inicio: string): Resultado {
  const fim = texto(form, "vigencia_fim");
  if (!DATA.test(fim)) return { ok: false, erros: { vigencia_fim: "Informe a data final da vigência." } };
  if (fim < inicio) return { ok: false, erros: { vigencia_fim: "O fim não pode ser antes do início." } };
  const obs = texto(form, "observacoes");
  if (obs.length > 1000) return { ok: false, erros: { observacoes: "Use no máximo 1000 caracteres." } };
  return { ok: true, dados: { vigencia_fim: fim, ...(obs ? { observacoes: obs } : {}) } };
}
