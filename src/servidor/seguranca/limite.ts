import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { headers } from "next/headers";
import { redis } from "../redis";
import { descreverErro } from "./descrever-erro";

/**
 * Limite de pedidos com contador no Redis (decisão do Lucas, 10/12/2026).
 * Não há bloqueio de conta: contra força bruta valem este limite, o limite por IP
 * e o CAPTCHA do Supabase Auth. Limite estourado vai para o registro de acesso
 * (exigirDentroDoLimiteComRegistro, em registro-de-acesso.ts).
 */
const REGRAS = {
  /** Entrar, criar conta, esqueci minha senha: por IP. */
  login: { pedidos: 10, janela: "5 m" },
  /** Gravações do plano (viagem, atividade): por usuário. */
  gravacao: { pedidos: 120, janela: "1 m" },
  /** Leituras do plano: por usuário. Abrir uma tela lê o plano numa chamada só. */
  leitura: { pedidos: 300, janela: "1 m" },
  /**
   * Migração do plano local para a conta: rara e pesada. Cada pedido leva até 700 KB, e um plano
   * grande vai em algumas partes (src/repositorio/migracao/partes-do-plano.ts).
   */
  migracao: { pedidos: 20, janela: "1 h" },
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
  /**
   * @param primeiraRecusaDaJanela Verdadeiro só na primeira recusa de cada janela, a única que vai
   * para o registro de acesso: quem insiste depois de barrado não enche a tabela.
   */
  constructor(readonly primeiraRecusaDaJanela: boolean) {
    super("Muitas tentativas. Espere um pouco e tente de novo.");
  }
}

/** IP do cliente como a Vercel informa. Fora da Vercel, cai para "desconhecido". */
export async function ipDoPedido(): Promise<string> {
  const cabecalhos = await headers();
  return cabecalhos.get("x-real-ip") ?? cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
}

/**
 * Lança LimiteExcedido se a chave (IP ou id do usuário) passou do limite.
 * Quando o Redis demora demais, o Upstash deixa o pedido passar (`reason: "timeout"`): melhor que
 * travar o app inteiro, mas o limite fica desligado sem ninguém ver, então vai para o log.
 */
export async function exigirDentroDoLimite(tipo: TipoLimite, chave: string): Promise<void> {
  const { success, reset, reason } = await limitador(tipo).limit(chave);
  if (reason === "timeout") console.error("Limite de pedidos sem resposta do Redis: o pedido passou.", tipo);
  if (!success) throw new LimiteExcedido(await primeiraRecusaDaJanela(tipo, chave, reset));
}

/**
 * Marca no Redis, até a janela acabar (`reset`, em milissegundos), que esta chave já foi recusada.
 * Se a marcação falhar, a recusa continua valendo (a pessoa lê "Muitas tentativas", e não um erro
 * genérico); só não vai para o registro de acesso.
 */
async function primeiraRecusaDaJanela(tipo: TipoLimite, chave: string, reset: number): Promise<boolean> {
  const ateAJanelaAcabar = Math.max(1000, reset - Date.now());
  try {
    const marcou = await redis().set(`partiu:recusa-registrada:${tipo}:${chave}`, 1, { nx: true, px: ateAJanelaAcabar });
    return marcou === "OK";
  } catch (erro) {
    console.error("Limite de pedidos: não deu para marcar a recusa.", descreverErro(erro));
    return false;
  }
}
