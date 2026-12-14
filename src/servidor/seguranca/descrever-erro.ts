import "server-only";
import { isAuthError } from "@supabase/supabase-js";
import type { z } from "zod";
import { ErroNoBanco } from "../plano/erro-no-banco";

/** O teto de cada texto no log: um erro enorme não enche o registro do servidor. */
const TAMANHO_MAXIMO = 300;

/**
 * Um pedido barrado porque veio de outro endereço que não o SITE_URL. A origem vai para o log:
 * é o que mostra um SITE_URL errado num deploy (um preview da Vercel, o www a mais), em que toda
 * ação falharia com a mensagem genérica sem dizer por quê.
 */
export class OrigemRecusada extends Error {
  constructor(readonly origem: string | null) {
    super("Origem do pedido não permitida.");
    this.name = "OrigemRecusada";
  }
}

/**
 * Erros que sabemos que não trazem dado da pessoa na mensagem, e por isso ela vai para o log:
 * - ErroNoBanco: a regra que barrou, escrita nas funções do Postgres ("A data precisa estar
 *   dentro da viagem."), ou a restrição da tabela pelo nome. Os valores da linha ficam no
 *   `details` do Postgres, que não guardamos;
 * - UpstashError: o Redis do limite de pedidos (um token errado, por exemplo);
 * - a falta de uma variável de ambiente, que diz só o nome dela (src/servidor/ambiente.ts).
 */
function mensagemSemDadoDaPessoa(erro: Error): string | null {
  if (erro instanceof ErroNoBanco) return `${erro.codigo} ${erro.message}`;
  if (erro instanceof OrigemRecusada) return `origem ${erro.origem ?? "ausente"}`;
  if (erro.name === "UpstashError" || erro.message.startsWith("Variáveis de ambiente")) return erro.message;
  return null;
}

/**
 * O que vai para o log do servidor quando algo inesperado falha: o tipo do erro e, dos que
 * sabemos que não trazem dado da pessoa, a mensagem. Dos outros, nunca a mensagem: a de um erro
 * do Supabase Auth pode trazer o e-mail digitado. Do Supabase Auth vai o código ("over_request_rate_limit").
 */
export function descreverErro(erro: unknown): string {
  if (!(erro instanceof Error)) return "desconhecido";
  const mensagem = mensagemSemDadoDaPessoa(erro);
  if (mensagem) return `${erro.name}: ${mensagem}`.slice(0, TAMANHO_MAXIMO);
  if (isAuthError(erro) && erro.code) return `${erro.name} ${erro.code}`;
  return erro.name;
}

/**
 * Onde a validação recusou um pedido: o caminho de cada campo e o tipo do problema, como
 * "atividades.0.titulo too_big", nunca o valor. Serve para achar um navegador com a versão velha
 * do app, ou alguém mexendo nos pedidos (um campo a mais, como um dono forjado).
 */
export function descreverRecusaDaValidacao(erro: z.ZodError): string {
  return erro.issues
    .slice(0, 5)
    .map((problema) => [problema.path.join(".") || "(entrada)", problema.code].join(" "))
    .join(", ")
    .slice(0, TAMANHO_MAXIMO);
}
