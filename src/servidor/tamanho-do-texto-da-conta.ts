import "server-only";
import { tamanhoDoTexto, type TamanhoDoTexto } from "@/dominio/tamanho-do-texto";
import { ErroNoBanco } from "./plano/erro-no-banco";
import { descreverErro } from "./seguranca/descrever-erro";
import { clienteSupabase } from "./supabase";

/**
 * O tamanho do texto que a pessoa da sessão escolheu (perfil.tamanho_texto), para a página já abrir
 * nele, também num computador onde ela nunca apertou o Aa. A RLS devolve só o perfil da própria
 * pessoa. Null quando não deu para ler: a página fica com o tamanho guardado neste navegador.
 * Só para quem tem sessão; o layout raiz lê uma vez por página aberta (a navegação entre as telas
 * não renderiza o layout de novo).
 */
export async function tamanhoDoTextoDaConta(): Promise<TamanhoDoTexto | null> {
  const supabase = await clienteSupabase();
  const { data, error } = await supabase.from("perfil").select("tamanho_texto").maybeSingle();
  if (error) {
    console.error("Não deu para ler o tamanho do texto da conta.", descreverErro(new ErroNoBanco(error)));
    return null;
  }
  return data ? tamanhoDoTexto(data.tamanho_texto) : null;
}
