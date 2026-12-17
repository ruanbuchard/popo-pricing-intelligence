/**
 * Fase 11 (F10-R01): leitura e validação do formulário de projeções.
 * Código puro: recebe o FormData e devolve o que será gravado pela função
 * transacional `salvar_projecao`, ou os erros por campo. Valores saem como
 * texto decimal; percentuais digitados (10,5) viram fração ("0.105").
 */
import { Decimal } from "@/modules/pricing-engine";
import { lerNumeroBR } from "@/modules/cadastros/validacao";
import { CAMPOS_AGREGADOS } from "./campos";

export { CAMPOS_AGREGADOS };

export const STATUS_PROJECAO = ["ficticia", "estimada", "confirmada", "pendente"] as const;

export interface DadosProjecao {
  cabecalho: Record<string, string | null>;
  itens: Array<{ produto_id: string; quantidade: string; preco_venda: string | null; desconto: string; custo_unitario: string | null }>;
  modalidades: Array<{ condicao_codigo: string; participacao: string }>;
}

export type LeituraProjecao = { ok: true; dados: DadosProjecao } | { ok: false; erros: Record<string, string> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (f: FormData, n: string) => {
  const v = f.get(n);
  return typeof v === "string" ? v.trim() : "";
};

export function lerFormularioProjecao(form: FormData, produtos: readonly string[], condicoes: readonly string[]): LeituraProjecao {
  const erros: Record<string, string> = {};
  const id = texto(form, "id");
  const novo = id === "";
  if (!novo && !UUID.test(id)) erros.id = "Projeção inválida.";
  const modo = texto(form, "modo");
  if (modo !== "consolidado" && modo !== "composicao") erros.modo = "Escolha o modo da projeção.";

  const cab: Record<string, string | null> = { id: novo ? null : id, modo };
  if (novo) {
    const codigo = texto(form, "codigo").toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(codigo)) erros.codigo = "Use de 2 a 20 letras maiúsculas, números, hífen ou sublinhado.";
    cab.codigo = codigo;
    const comp = texto(form, "competencia");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(comp)) erros.competencia = "Informe o mês de referência.";
    cab.competencia = `${comp}-01`;
  }
  const nome = texto(form, "nome");
  if (nome.length < 2 || nome.length > 80) erros.nome = "Use de 2 a 80 caracteres.";
  cab.nome = nome;
  const status = texto(form, "status_dado");
  if (!(STATUS_PROJECAO as readonly string[]).includes(status)) erros.status_dado = "Escolha a qualidade do dado.";
  cab.status_dado = status;
  const origem = texto(form, "origem");
  if (origem.length < 2 || origem.length > 200) erros.origem = "Informe a origem (2 a 200 caracteres).";
  cab.origem = origem;
  const dataRef = texto(form, "data_referencia");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataRef)) erros.data_referencia = "Informe a data de referência.";
  cab.data_referencia = dataRef;
  const resp = texto(form, "responsavel");
  if (resp.length < 2 || resp.length > 120) erros.responsavel = "Informe o responsável.";
  cab.responsavel = resp;
  const obs = texto(form, "observacoes");
  if (obs.length > 1000) erros.observacoes = "Use no máximo 1.000 caracteres.";
  cab.observacoes = obs || null;

  const itens: DadosProjecao["itens"] = [];
  const modalidades: DadosProjecao["modalidades"] = [];

  if (modo === "consolidado") {
    let algumVazio = false;
    for (const c of CAMPOS_AGREGADOS) {
      const l = lerNumeroBR(texto(form, c.nome));
      if (!l.ok) erros[c.nome] = "Valor inválido. Use o formato 1.234,56.";
      else if (l.valor !== null && new Decimal(l.valor).lt(0)) erros[c.nome] = "O valor não pode ser negativo.";
      else if (c.nome === "receita_bruta" && l.valor !== null && new Decimal(l.valor).isZero()) erros[c.nome] = "A receita bruta precisa ser maior que zero.";
      cab[c.nome] = l.ok ? l.valor : null;
      if (l.ok && l.valor === null) algumVazio = true;
    }
    if (algumVazio && status !== "pendente" && !erros.status_dado) {
      erros.status_dado = "Com algum valor em branco, a qualidade precisa ser Pendente: valor ausente nunca vira zero.";
    }
  } else if (modo === "composicao") {
    for (const c of CAMPOS_AGREGADOS) cab[c.nome] = null;
    for (const p of produtos) {
      const q = lerNumeroBR(texto(form, `q_${p}`));
      if (!q.ok) { erros[`q_${p}`] = "Quantidade inválida."; continue; }
      if (q.valor === null) continue; // produto fora da composição
      if (new Decimal(q.valor).lte(0)) { erros[`q_${p}`] = "A quantidade precisa ser maior que zero."; continue; }
      const preco = lerNumeroBR(texto(form, `p_${p}`));
      const custo = lerNumeroBR(texto(form, `c_${p}`));
      const desc = lerNumeroBR(texto(form, `d_${p}`));
      if (!preco.ok || (preco.valor !== null && new Decimal(preco.valor).lte(0))) erros[`p_${p}`] = "Preço inválido.";
      if (!custo.ok || (custo.valor !== null && new Decimal(custo.valor).lte(0))) erros[`c_${p}`] = "Custo inválido.";
      let d = "0";
      if (!desc.ok) erros[`d_${p}`] = "Desconto inválido.";
      else if (desc.valor !== null) {
        const f = new Decimal(desc.valor).div(100);
        if (f.lt(0) || f.gte(1)) erros[`d_${p}`] = "O desconto precisa estar entre 0% e menos de 100%.";
        else d = f.toFixed();
      }
      itens.push({
        produto_id: p,
        quantidade: q.valor,
        preco_venda: preco.ok ? preco.valor : null,
        desconto: d,
        custo_unitario: custo.ok ? custo.valor : null,
      });
    }
    if (itens.length === 0 && !Object.keys(erros).some((k) => k.startsWith("q_"))) erros.itens = "Informe a quantidade de pelo menos uma bateria.";
    let soma = new Decimal(0);
    for (const c of condicoes) {
      const l = lerNumeroBR(texto(form, `m_${c}`));
      if (!l.ok) { erros[`m_${c}`] = "Participação inválida."; continue; }
      if (l.valor === null) continue;
      const f = new Decimal(l.valor).div(100);
      if (f.lt(0) || f.gt(1)) { erros[`m_${c}`] = "Use um percentual de 0% a 100%."; continue; }
      // QA-02: 0% (como em branco) significa que a modalidade não participa; não grava contribuição zero.
      if (f.isZero()) continue;
      soma = soma.plus(f);
      modalidades.push({ condicao_codigo: c, participacao: f.toFixed() });
    }
    if (modalidades.length === 0) erros.modalidades = "Informe a participação de pelo menos uma modalidade de recebimento.";
    else if (!soma.eq(1)) erros.modalidades = `As participações somam ${soma.times(100).toFixed().replace(".", ",")}%; precisam somar exatamente 100%.`;
  }

  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, dados: { cabecalho: cab, itens, modalidades } };
}

export function lerDuplicacao(form: FormData): { ok: true; origem: string; codigo: string; nome: string; competencia: string } | { ok: false; erro: string } {
  const origem = texto(form, "origem_id");
  const codigo = texto(form, "codigo").toUpperCase();
  const nome = texto(form, "nome");
  const comp = texto(form, "competencia");
  if (!UUID.test(origem)) return { ok: false, erro: "Projeção de origem inválida." };
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(codigo)) return { ok: false, erro: "Código do novo cenário: use de 2 a 20 letras maiúsculas, números, hífen ou sublinhado." };
  if (nome.length < 2 || nome.length > 80) return { ok: false, erro: "Nome do novo cenário: use de 2 a 80 caracteres." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(comp)) return { ok: false, erro: "Informe o mês de referência do novo cenário." };
  return { ok: true, origem, codigo, nome, competencia: `${comp}-01` };
}

/**
 * QA-02: soma das participações digitadas, para mostrar em tempo real no
 * formulário. Em branco e 0% não participam. Devolve o total em pontos
 * percentuais (texto decimal) ou `null` se algum valor não puder ser lido.
 * A validação que vale continua sendo a de `lerFormularioProjecao`.
 */
export function somarParticipacoes(textos: string[]): { total: string; faltam: string; completa: boolean } | null {
  let soma = new Decimal(0);
  for (const t of textos) {
    const l = lerNumeroBR(t);
    if (!l.ok) return null;
    if (l.valor !== null) soma = soma.plus(l.valor);
  }
  return { total: soma.toFixed(), faltam: new Decimal(100).minus(soma).toFixed(), completa: soma.eq(100) };
}
