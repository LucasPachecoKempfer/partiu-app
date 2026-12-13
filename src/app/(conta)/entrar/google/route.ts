import { NextResponse } from "next/server";
import { contasConfiguradas } from "@/servidor/ambiente";
import { enderecoDaVolta, voltarParaEntrar } from "@/servidor/entrada-com-google";
import { ipDoPedido, LimiteExcedido } from "@/servidor/seguranca/limite";
import { exigirDentroDoLimiteComRegistro } from "@/servidor/seguranca/registro-de-acesso";
import { clienteSupabase } from "@/servidor/supabase";

/**
 * "Continuar com Google": manda a pessoa para a tela do Google (passo 1 em entrada-com-google.ts).
 * É um link e não um formulário porque a CSP tem form-action 'self', e o navegador barraria o
 * redirecionamento para o Google depois de um POST. Começar não muda dado nenhum: só grava o
 * verificador do PKCE, que a volta confere.
 */
export async function GET() {
  if (!contasConfiguradas()) return new NextResponse(null, { status: 404 });

  const supabase = await clienteSupabase();
  try {
    await exigirDentroDoLimiteComRegistro(supabase, "login", await ipDoPedido());
  } catch (erro) {
    if (erro instanceof LimiteExcedido) return voltarParaEntrar("muitas-tentativas");
    throw erro;
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: enderecoDaVolta(), skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("Entrar com Google: o Supabase não deu o endereço do Google.", error?.name);
    return voltarParaEntrar("google");
  }
  return NextResponse.redirect(data.url);
}
