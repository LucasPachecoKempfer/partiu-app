import { NextResponse, type NextRequest } from "next/server";
import { codigoDaVolta } from "@/esquemas/conta";
import { contasConfiguradas } from "@/servidor/ambiente";
import { irPara, voltarParaEntrar } from "@/servidor/entrada-com-google";
import { esquecerUsoSemConta } from "@/servidor/escolha-sem-conta";
import { descreverErro } from "@/servidor/seguranca/descrever-erro";
import { ipDoPedido, LimiteExcedido } from "@/servidor/seguranca/limite";
import { exigirDentroDoLimiteComRegistro, registrarAcesso } from "@/servidor/seguranca/registro-de-acesso";
import { clienteSupabase } from "@/servidor/supabase";
import { destinoDepoisDeEntrar } from "@/servidor/volta-para-a-conta";

/**
 * Sem o verificador do PKCE neste navegador, a troca falha antes de chegar ao Supabase: ninguém
 * começou a entrar por aqui, é um link solto ou plantado.
 */
const SEM_O_VERIFICADOR = "pkce_code_verifier_not_found";

/**
 * A volta do Google (passo 3 em entrada-com-google.ts): troca o código pela sessão e abre o Início
 * (ou Perfil e conta, para quem saiu para entrar de novo antes de apagar a conta).
 * Precisa ser GET porque quem chama é o redirecionamento do Supabase; a troca só funciona com o
 * verificador do PKCE gravado neste navegador na ida.
 * Como a ida, conta no limite de pedidos por IP: sem ele, quem chama este endereço em loop
 * faria o Supabase trabalhar à toa. Qualquer falha volta para Entrar com o aviso, e não numa página 500.
 */
export async function GET(request: NextRequest) {
  if (!contasConfiguradas()) return new NextResponse(null, { status: 404 });

  const parametros = request.nextUrl.searchParams;
  // Quem desiste na tela do Google volta para Entrar sem aviso de erro: foi escolha, não falha.
  if (parametros.get("error") === "access_denied") return irPara("/entrar");
  if (parametros.has("error")) {
    registrarErroDoSupabase(parametros);
    return voltarParaEntrar("google");
  }

  const codigo = codigoDaVolta.safeParse(parametros.get("code"));
  if (!codigo.success) return voltarParaEntrar("google");

  try {
    return await trocarCodigoPelaSessao(codigo.data);
  } catch (erro) {
    if (erro instanceof LimiteExcedido) return voltarParaEntrar("muitas-tentativas");
    console.error("Entrar com Google: erro inesperado na volta.", descreverErro(erro));
    return voltarParaEntrar("google");
  }
}

/**
 * O Supabase voltou com um erro em vez do código (o gatilho que cria o perfil falhou, por exemplo).
 * Vai para o log do servidor, só os códigos, e limpos: o endereço pode ter sido montado por qualquer um.
 */
function registrarErroDoSupabase(parametros: URLSearchParams) {
  const limpo = (nome: string) => (parametros.get(nome) ?? "").replace(/[^\w-]/g, "").slice(0, 60);
  console.error("Entrar com Google: o Supabase voltou com erro.", limpo("error"), limpo("error_code"));
}

/**
 * Confere o limite de pedidos e troca o código pela sessão. A falha só vai para o registro de
 * acesso quando alguém de fato tentou entrar: um link sem o verificador encheria a tabela com
 * pedidos que nem chegaram ao Supabase.
 */
async function trocarCodigoPelaSessao(codigo: string): Promise<NextResponse> {
  const supabase = await clienteSupabase();
  await exigirDentroDoLimiteComRegistro(supabase, "login", await ipDoPedido());

  const { error } = await supabase.auth.exchangeCodeForSession(codigo);
  if (!error) {
    await registrarAcesso(supabase, "login_ok");
    await esquecerUsoSemConta();
    return irPara(await destinoDepoisDeEntrar());
  }
  if (error.code !== SEM_O_VERIFICADOR) await registrarAcesso(supabase, "login_falhou");
  console.error("Entrar com Google: a troca do código pela sessão falhou.", descreverErro(error));
  return voltarParaEntrar("google");
}
