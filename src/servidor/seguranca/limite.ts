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
  /**
   * Pedidos livres que vão para a IA gratuita: por usuário, para uma pessoa só não gastar a cota
   * grátis de todo mundo (decisão do Lucas, 17/12/2026). O teto do site inteiro fica em
   * exigirCotaDaIaDoSite, mais abaixo.
   */
  pedido_livre: { pedidos: 5, janela: "1 d" },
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
 * O plano grátis do Groq dá uns 100 pedidos por dia para o site inteiro (dezembro de 2026). O
 * teto fica um pouco abaixo, para o assistente avisar que a cota do dia acabou antes de o Groq
 * começar a recusar.
 */
const COTA_DA_IA_POR_DIA = 90;

let limitadorDaIa: Ratelimit | undefined;

/** Uma chave só: a cota é do site, não de uma pessoa. */
const CHAVE_DO_SITE = "site";

/**
 * Lança CotaDaIaEsgotada quando o site já usou a cota grátis do dia. Ao contrário dos outros
 * limites, este fecha quando o Redis não responde a tempo (CotaDaIaSemResposta): sem saber quanto
 * já foi gasto, o pedido não vai para a IA, e o assistente diz que não conseguiu falar com ela,
 * e não que a cota acabou, porque daqui a pouco pode dar certo.
 */
export async function exigirCotaDaIaDoSite(): Promise<void> {
  limitadorDaIa ??= new Ratelimit({
    redis: redis(),
    limiter: Ratelimit.slidingWindow(COTA_DA_IA_POR_DIA, "1 d"),
    prefix: "partiu:limite:ia_do_site",
  });
  const { success, reason } = await limitadorDaIa.limit(CHAVE_DO_SITE);
  if (reason === "timeout") {
    console.error("Cota da IA sem resposta do Redis: o pedido não foi para a IA.");
    throw new CotaDaIaSemResposta();
  }
  if (!success) throw new CotaDaIaEsgotada();
}

export class CotaDaIaEsgotada extends Error {
  constructor() {
    super("A cota grátis da IA acabou por hoje.");
  }
}

export class CotaDaIaSemResposta extends Error {
  constructor() {
    super("O Redis não respondeu a tempo para conferir a cota da IA.");
  }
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
