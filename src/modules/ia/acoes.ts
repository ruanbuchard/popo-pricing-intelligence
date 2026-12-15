"use server";

/**
 * Fase 08: Server Function do analista. Roda só no servidor: a chave da OpenAI
 * nunca chega ao navegador. Exige sessão ativa de Administrador ou Gestor.
 */
import { obterSessao } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hojeSP } from "@/modules/cadastros/formatar";
import { carregarContextoIA } from "./carregador";
import { estadoIA } from "./config";
import { provedorOpenAI, provedorSimulado } from "./provedor";
import { type ResultadoAnalise, executarAnalise } from "./servico";

export async function analisarComIA(entrada: unknown): Promise<ResultadoAnalise> {
  const sessao = await obterSessao();
  const usuario = sessao.tipo === "ativo" ? { id: sessao.usuario.id, papel: sessao.usuario.papel } : null;
  const client = await createSupabaseServerClient();
  return executarAnalise(entrada, {
    estado: estadoIA(),
    usuario,
    carregarContexto: (p) => carregarContextoIA(client, p, hojeSP()),
    provedor: (e) => (e.config.provedor === "mock" ? provedorSimulado() : provedorOpenAI(e.config.chave!)),
  });
}
