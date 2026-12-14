import { NextResponse } from "next/server";
import { contasConfiguradas } from "@/servidor/ambiente";
import { descreverErro } from "@/servidor/seguranca/descrever-erro";
import { enderecoDaVolta, voltarParaEntrar } from "@/servidor/entrada-com-google";
import { ipDoPedido, LimiteExcedido } from "@/servidor/seguranca/limite";
import { exigirDentroDoLimiteComRegistro } from "@/servidor/seguranca/registro-de-acesso";
import { clienteSupabase } from "@/servidor/supabase";

/**
 * "Continuar com Google": manda a pessoa para a tela do Google (passo 1 em entrada-com-google.ts).
 * É um link e não um formulário porque a CSP tem form-action 'self', e o navegador barraria o
 * redirecionamento para o Google depois de um POST. Começar não muda dado nenhum: só grava o
 * verificador do PKCE, que a volta confere.
 * Qualquer falha (o Redis do limite fora do ar, por exemplo) volta para Entrar com o aviso, e
 * não numa página 500 em branco.
 */
export async function GET() {
  if (!contasConfiguradas()) return new NextResponse(null, { status: 404 });

  try {
    return await irParaOGoogle();
  } catch (erro) {
    if (erro instanceof LimiteExcedido) return voltarParaEntrar("muitas-tentativas");
    console.error("Entrar com Google: erro inesperado na ida.", descreverErro(erro));
    return voltarParaEntrar("google");
  }
}

/** Confere o limite de pedidos e pede ao Supabase o endereço da tela do Google. */
async function irParaOGoogle(): Promise<NextResponse> {
  const supabase = await clienteSupabase();
  await exigirDentroDoLimiteComRegistro(supabase, "login", await ipDoPedido());

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: enderecoDaVolta(), skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("Entrar com Google: o Supabase não deu o endereço do Google.", error ? descreverErro(error) : "sem endereço");
    return voltarParaEntrar("google");
  }
  return NextResponse.redirect(data.url);
}
