"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { usuarioComPapel } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { carregarContextoImportacao, importacaoConfirmadaDoArquivo } from "@/modules/dados/importacao";
import { LIMITES, modeloPorId } from "./modelos";
import { validarImportacao } from "./validacao";
import { lerPlanilha } from "./xlsx";

export interface EstadoImportacao {
  erro?: string;
}

const PAPEIS = ["admin", "gestor"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROTA = "/administracao/importacao";

const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/** Etapas 1 a 8: lê, valida e guarda a prévia. Nenhum cadastro é gravado aqui. */
export async function validarArquivo(_: EstadoImportacao, form: FormData): Promise<EstadoImportacao> {
  const usuario = await usuarioComPapel(PAPEIS);
  if (!usuario) return { erro: "Seu perfil não tem permissão para importar." };
  const modelo = modeloPorId(String(form.get("modelo") ?? ""));
  if (!modelo) return { erro: "Escolha um modelo." };
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo .xlsx." };
  if (arquivo.size > LIMITES.bytes) return { erro: `Arquivo maior que ${LIMITES.bytes / 1024 / 1024} MB.` };
  const nome = arquivo.name.slice(0, 200) || "arquivo.xlsx";
  if (!/\.xlsx$/i.test(nome)) return { erro: "Use um arquivo .xlsx (planilhas .xlsm, com macros, e .xls antigas não são aceitas)." };

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const leitura = lerPlanilha(bytes, modelo.aba);
  if (!leitura.ok) return { erro: leitura.erro };

  const client = await createSupabaseServerClient();
  const hash = createHash("sha256").update(bytes).digest("hex");
  const anterior = await importacaoConfirmadaDoArquivo(client, modelo.id, hash);
  if (anterior) return { erro: `Este arquivo já foi importado para ${modelo.titulo} em ${dataHora(anterior.confirmado_em)}. Nada foi gravado de novo.` };

  const previa = validarImportacao(modelo, leitura.linhas, await carregarContextoImportacao(client, modelo.id));
  if (!previa.ok) return { erro: previa.erro };

  const { data, error } = await client
    .from("importacoes")
    .insert({
      modelo: modelo.id,
      nome_arquivo: nome,
      hash_arquivo: hash,
      tamanho_bytes: bytes.byteLength,
      total_linhas: previa.total,
      novos: previa.novos,
      existentes: previa.existentes,
      erros: previa.erros,
      linhas: previa.linhas,
      resultado: previa.avisos.length ? { avisos: previa.avisos } : null,
    })
    .select("id")
    .single();
  if (error || !data) return { erro: "Não foi possível guardar a prévia. Nada foi gravado." };
  redirect(`${ROTA}?importacao=${data.id}#previa`);
}

/** Etapas 9 a 12: confirmação explícita, gravação numa transação e relatório. */
export async function confirmarImportacao(_: EstadoImportacao, form: FormData): Promise<EstadoImportacao> {
  const usuario = await usuarioComPapel(PAPEIS);
  if (!usuario) return { erro: "Seu perfil não tem permissão para importar." };
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { erro: "Importação inválida." };
  if (form.get("confirmo") !== "sim") return { erro: "Marque a confirmação para gravar." };
  const client = await createSupabaseServerClient();
  const { error } = await client.rpc("confirmar_importacao", { p_id: id });
  if (error) {
    const msg = error.code === "P0001" || error.code === "P0002" ? error.message.replace(/[^\p{L}\p{N}\s.,:;()%-]/gu, "").slice(0, 240) : error.code === "42501" ? "Seu perfil não tem permissão para gravar estes cadastros." : error.code === "23505" ? "Este arquivo já foi importado, ou um registro foi criado por outra pessoa. Nada foi gravado." : error.code === "23P01" ? "Uma vigência cadastrada depois da prévia se sobrepõe a uma linha do arquivo. Nada foi gravado. Valide o arquivo de novo." : "O banco recusou a gravação e nada foi gravado. Valide o arquivo de novo.";
    return { erro: msg };
  }
  revalidatePath(ROTA);
  redirect(`${ROTA}?importacao=${id}#previa`);
}

export async function cancelarImportacao(form: FormData): Promise<void> {
  const usuario = await usuarioComPapel(PAPEIS);
  const id = String(form.get("id") ?? "");
  if (!usuario || !UUID.test(id)) redirect(ROTA);
  const client = await createSupabaseServerClient();
  await client.from("importacoes").update({ status: "cancelada" }).eq("id", id).eq("status", "validada");
  revalidatePath(ROTA);
  redirect(`${ROTA}?importacao=${id}#previa`);
}
