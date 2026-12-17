import "server-only";
import { z } from "zod";

/**
 * Variáveis de ambiente do servidor, validadas na primeira leitura.
 * Nenhuma delas começa com NEXT_PUBLIC_: o navegador nunca fala com o Supabase nem com o Redis.
 * Valores reais ficam no .env.local (fora do Git) e nas variáveis da Vercel. Ver .env.example.
 */
const esquema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(10),
  /** Domínio público do site, usado para conferir a origem dos pedidos. Ex.: https://partiu.app */
  SITE_URL: z.url(),
});

export type Ambiente = z.infer<typeof esquema>;

let cache: Ambiente | undefined;

export function ambiente(): Ambiente {
  if (!cache) {
    const leitura = esquema.safeParse(process.env);
    if (!leitura.success) {
      // Mostra só os nomes que faltam, nunca os valores.
      const faltando = leitura.error.issues.map((problema) => problema.path.join(".")).join(", ");
      throw new Error(`Variáveis de ambiente ausentes ou inválidas: ${faltando}. Veja .env.example.`);
    }
    cache = leitura.data;
  }
  return cache;
}

/**
 * Chave de site do CAPTCHA (Turnstile) das telas de conta. Não é segredo: ela vai para o navegador,
 * pelas props, para desenhar a caixinha; a chave secreta fica só no Supabase, que confere o token.
 * Sem ela, as telas não mostram o CAPTCHA, e o Supabase recusa entrar se o dele estiver ligado.
 */
export function chaveDoCaptcha(): string | undefined {
  return process.env.TURNSTILE_SITE_KEY || undefined;
}

/**
 * Chave da IA gratuita dos pedidos livres do assistente (o Groq, numa conta sem cartão cadastrado:
 * docs/plano-etapa-3.md). Opcional: sem ela, o assistente entende só pelas palavras-chave e pelos
 * botões. É segredo: só src/servidor/assistente/tradutor.ts a usa, e ela nunca vai para o navegador.
 */
export function chaveDaIa(): string | undefined {
  return process.env.GROQ_API_KEY || undefined;
}

/** As contas (Supabase) só entram na etapa 2; até lá o app roda sem essas variáveis. */
export function contasConfiguradas(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
}
