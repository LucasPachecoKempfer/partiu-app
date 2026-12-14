import "server-only";
import { isIP } from "node:net";
import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { descreverErro } from "./descrever-erro";
import { exigirDentroDoLimite, ipDoPedido, LimiteExcedido, type TipoLimite } from "./limite";

/**
 * Registro de acesso (tabela registro_acesso, decidido pelo Lucas em 13/12/2026): quem entrou,
 * quem errou a senha, quem estourou um limite, de que IP e com que navegador. Serve para
 * investigar um ataque; o app não lê nada dele, a consulta é no painel do Supabase.
 * O servidor grava com a sessão da pessoa (ou sem sessão), nunca com a chave secreta.
 * Nada do plano nem o e-mail digitado entram aqui. O banco apaga o que passar de 90 dias.
 */
export type EventoDeAcesso =
  | "login_ok"
  | "login_falhou"
  | "cadastro"
  | "recuperacao"
  | "senha_trocada"
  | "saida"
  | "limite_excedido"
  | "conta_apagada";

/** O mesmo teto da coluna agente: um navegador com um user-agent enorme não derruba a gravação. */
const TAMANHO_MAXIMO_DO_AGENTE = 300;

/**
 * Grava o evento com o IP e o navegador do pedido. O dono é quem tem sessão neste cliente agora
 * (depois de entrar, já é a pessoa que entrou); sem sessão, a linha fica sem dono.
 * Nunca lança: um registro que falhou não pode impedir ninguém de entrar. A falha vai para o
 * log do servidor, só com o código do erro.
 */
export async function registrarAcesso(supabase: SupabaseClient, evento: EventoDeAcesso): Promise<void> {
  try {
    const { data } = await supabase.auth.getClaims();
    const { error } = await supabase.from("registro_acesso").insert({
      usuario_id: data?.claims.sub ?? null,
      evento,
      ...(await origemDoPedido()),
    });
    if (error) console.error("Registro de acesso não gravado", evento, error.code);
  } catch (erro) {
    console.error("Registro de acesso não gravado", evento, descreverErro(erro));
  }
}

/** O limite de pedidos, com a primeira recusa de cada janela no registro de acesso. */
export async function exigirDentroDoLimiteComRegistro(
  supabase: SupabaseClient,
  tipo: TipoLimite,
  chave: string,
): Promise<void> {
  try {
    await exigirDentroDoLimite(tipo, chave);
  } catch (erro) {
    if (erro instanceof LimiteExcedido && erro.primeiraRecusaDaJanela) {
      await registrarAcesso(supabase, "limite_excedido");
    }
    throw erro;
  }
}

/** IP (só se for um IP de verdade; fora da Vercel pode não haver) e navegador de quem pediu. */
async function origemDoPedido(): Promise<{ ip: string | null; agente: string | null }> {
  const ip = await ipDoPedido();
  const agente = (await headers()).get("user-agent");
  return { ip: isIP(ip) ? ip : null, agente: agente?.slice(0, TAMANHO_MAXIMO_DO_AGENTE) ?? null };
}
