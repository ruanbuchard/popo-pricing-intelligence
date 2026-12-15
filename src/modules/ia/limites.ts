/**
 * Fase 08: limites de consumo do analista, proporcionais ao MVP.
 *
 * Em memória do processo (uma instância na Railway). Reiniciar o serviço zera
 * as contagens: o teto real de gasto é o orçamento do projeto na OpenAI.
 * - por usuário: N análises por hora (janela deslizante);
 * - global: N análises por dia (janela deslizante de 24 h);
 * - uma análise por vez por usuário (bloqueia cliques repetidos).
 */
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

const porUsuario = new Map<string, number[]>();
let global: number[] = [];
const emAndamento = new Set<string>();

export type Reserva =
  | { ok: true; liberar: () => void }
  | { ok: false; motivo: "em_andamento" | "limite_usuario" | "limite_global"; tentarEmMinutos: number };

export function reservar(usuarioId: string, limiteHora: number, limiteDia: number, agora = Date.now()): Reserva {
  if (emAndamento.has(usuarioId)) return { ok: false, motivo: "em_andamento", tentarEmMinutos: 1 };
  const u = (porUsuario.get(usuarioId) ?? []).filter((t) => agora - t < HORA);
  global = global.filter((t) => agora - t < DIA);
  if (global.length >= limiteDia) return { ok: false, motivo: "limite_global", tentarEmMinutos: Math.ceil((DIA - (agora - global[0]!)) / 60000) };
  if (u.length >= limiteHora) return { ok: false, motivo: "limite_usuario", tentarEmMinutos: Math.ceil((HORA - (agora - u[0]!)) / 60000) };
  u.push(agora);
  global.push(agora);
  porUsuario.set(usuarioId, u);
  emAndamento.add(usuarioId);
  let liberado = false;
  return {
    ok: true,
    liberar: () => {
      if (liberado) return;
      liberado = true;
      emAndamento.delete(usuarioId);
    },
  };
}

/** Só para testes. */
export function zerarLimites() {
  porUsuario.clear();
  global = [];
  emAndamento.clear();
}
