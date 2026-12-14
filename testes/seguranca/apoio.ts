/**
 * O que os testes de segurança usam para falar com o Supabase local (`npx supabase start`).
 *
 * As chaves vêm do .env.local, lido pelo vitest.config.mts. Sem elas, `configurado` é falso e os
 * testes que dependem do banco são pulados. No CI isso nunca pode acontecer em silêncio:
 * ambiente.test.ts falha se o Supabase ou o Redis locais não estiverem configurados.
 */
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_DO_SUPABASE = process.env.SUPABASE_URL ?? "";
const CHAVE_PUBLICAVEL = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const CHAVE_SECRETA = process.env.SUPABASE_SECRET_KEY ?? ""; // só nos testes; o app nunca usa

export const configurado = Boolean(URL_DO_SUPABASE && CHAVE_PUBLICAVEL && CHAVE_SECRETA);

/** O Redis do limite de pedidos (o local do docker compose, ou o Upstash se apontado). */
export const redisConfigurado = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);

/**
 * O Supabase local tem o CAPTCHA ligado, com a chave secreta de teste da Cloudflare
 * (supabase/config.jsonc), que aprova este token falso. Sem token, entrar é recusado.
 */
export const TOKEN_DE_TESTE_DO_CAPTCHA = "XXXX.DUMMY.TOKEN.XXXX";

/** Cada cliente guarda a sessão só na memória do teste, sem renovar sozinho. */
const opcoes = { auth: { persistSession: false, autoRefreshToken: false } };

export type Conta = { id: string };

/** Uma conta com a sessão aberta: o cliente fala com o banco como essa pessoa. */
export type PessoaDeTeste = Conta & { cliente: SupabaseClient };

/** Passa por cima da RLS: só para preparar e conferir os testes, nunca para o que está sendo testado. */
export function criarAdmin(): SupabaseClient {
  return createClient(URL_DO_SUPABASE, CHAVE_SECRETA, opcoes);
}

/** Quem não entrou: o banco atende como anon. */
export function criarAnonimo(): SupabaseClient {
  return createClient(URL_DO_SUPABASE, CHAVE_PUBLICAVEL, opcoes);
}

/**
 * Cria uma conta confirmada e entra com ela. Cada entrada conta no limite do Supabase Auth
 * (30 por IP a cada 5 minutos), então cada arquivo entra só com as pessoas de que precisa.
 */
export async function criarPessoa(admin: SupabaseClient): Promise<PessoaDeTeste> {
  const email = `teste-${randomUUID()}@exemplo.test`;
  const senha = `Senha-${randomUUID()}`;
  const { id } = await criarConta(admin, email, senha);
  return { id, cliente: await entrar(email, senha) };
}

/** Entra com e-mail e senha num cliente novo, passando o CAPTCHA de teste. */
export async function entrar(email: string, senha: string): Promise<SupabaseClient> {
  const cliente = criarAnonimo();
  const login = await cliente.auth.signInWithPassword({
    email,
    password: senha,
    options: { captchaToken: TOKEN_DE_TESTE_DO_CAPTCHA },
  });
  if (login.error) throw login.error;
  return cliente;
}

/** Uma conta que nunca entra (não gasta o limite de entradas); o plano dela é montado pelo admin. */
export function criarContaSemEntrar(admin: SupabaseClient): Promise<Conta> {
  return criarConta(admin, `teste-${randomUUID()}@exemplo.test`, `Senha-${randomUUID()}`);
}

/** Apaga as contas do teste, e o plano delas junto (on delete cascade). Pula as que nem chegaram a ser criadas. */
export async function apagarContas(admin: SupabaseClient | undefined, contas: (Conta | undefined)[]) {
  if (!admin) return;
  const criadas = contas.filter((conta): conta is Conta => conta !== undefined);
  await Promise.all(criadas.map((conta) => admin.auth.admin.deleteUser(conta.id)));
}

async function criarConta(admin: SupabaseClient, email: string, senha: string): Promise<Conta> {
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("usuário não criado");
  return { id: data.user.id };
}
