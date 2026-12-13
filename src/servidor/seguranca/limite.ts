import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { headers } from "next/headers";
import { redis } from "../redis";

/**
 * Limite de pedidos com contador no Redis (decisão do Lucas, 10/12/2026).
 * Não há bloqueio de conta: contra força bruta valem este limite, o limite por IP
 * e o CAPTCHA do Supabase Auth.
 */
const REGRAS = {
  /** Entrar, criar conta, esqueci minha senha: por IP. */
  login: { pedidos: 10, janela: "5 m" },
  /** Gravações do plano (viagem, atividade): por usuário. */
  gravacao: { pedidos: 120, janela: "1 m" },
  /** Leituras do plano: por usuário. Abrir uma tela lê o plano numa chamada só. */
  leitura: { pedidos: 300, janela: "1 m" },
  /** Migração do plano local para a conta: rara e pesada. */
  migracao: { pedidos: 5, janela: "1 h" },
} as const;

export type TipoLimite = keyof typeof REGRAS;

const limitadores = new Map<TipoLimite, Ratelimit>();

function limitador(tipo: TipoLimite): Ratelimit {
  let existente = limitadores.get(tipo);
  if (!existente) {
    const { pedidos, janela } = REGRAS[tipo];
    existente = new Ratelimit({
      redis: redis(),
      limiter: Ratelimit.slidingWindow(pedidos, janela),
      prefix: `partiu:limite:${tipo}`,
    });
    limitadores.set(tipo, existente);
  }
  return existente;
}

export class LimiteExcedido extends Error {
  constructor() {
    super("Muitas tentativas. Espere um pouco e tente de novo.");
  }
}

/** IP do cliente como a Vercel informa. Fora da Vercel, cai para "desconhecido". */
export async function ipDoPedido(): Promise<string> {
  const cabecalhos = await headers();
  return cabecalhos.get("x-real-ip") ?? cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
}

/** Lança LimiteExcedido se a chave (IP ou id do usuário) passou do limite. */
export async function exigirDentroDoLimite(tipo: TipoLimite, chave: string): Promise<void> {
  const { success } = await limitador(tipo).limit(chave);
  if (!success) throw new LimiteExcedido();
}
