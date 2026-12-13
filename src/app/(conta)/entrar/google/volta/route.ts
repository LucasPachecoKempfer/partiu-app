import { NextResponse, type NextRequest } from "next/server";
import { codigoDaVolta } from "@/esquemas/conta";
import { contasConfiguradas } from "@/servidor/ambiente";
import { irPara, voltarParaEntrar } from "@/servidor/entrada-com-google";
import { registrarAcesso } from "@/servidor/seguranca/registro-de-acesso";
import { clienteSupabase } from "@/servidor/supabase";

/**
 * A volta do Google (passo 3 em entrada-com-google.ts): troca o código pela sessão e abre o Início.
 * Precisa ser GET porque quem chama é o redirecionamento do Supabase; a troca só funciona com o
 * verificador do PKCE gravado neste navegador na ida.
 */
export async function GET(request: NextRequest) {
  if (!contasConfiguradas()) return new NextResponse(null, { status: 404 });

  const parametros = request.nextUrl.searchParams;
  // Quem desiste na tela do Google volta para Entrar sem aviso de erro: foi escolha, não falha.
  if (parametros.get("error") === "access_denied") return irPara("/entrar");

  const codigo = codigoDaVolta.safeParse(parametros.get("code"));
  if (!codigo.success) return voltarParaEntrar("google");

  const supabase = await clienteSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(codigo.data);
  await registrarAcesso(supabase, error ? "login_falhou" : "login_ok");
  if (error) {
    console.error("Entrar com Google: a troca do código pela sessão falhou.", error.code ?? error.name);
    return voltarParaEntrar("google");
  }
  return irPara("/");
}
