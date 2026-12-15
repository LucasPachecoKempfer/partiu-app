"use server";

import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import {
  CAMPO_DO_CAPTCHA,
  confirmacaoDeLink,
  entradaNaConta,
  errosDosCampos,
  novaConta,
  novaSenha,
  pedidoComEmail,
  tokenDoCaptcha,
  type ErrosDosCampos,
} from "@/esquemas/conta";
import { esquecerUsoSemConta, lembrarUsoSemConta } from "../escolha-sem-conta";
import { descreverErro } from "../seguranca/descrever-erro";
import { exigirDentroDoLimite, ipDoPedido, LimiteExcedido } from "../seguranca/limite";
import { exigirMesmaOrigem } from "../seguranca/origem";
import { exigirUsuario, SemSessao } from "../seguranca/posse";
import { exigirDentroDoLimiteComRegistro, registrarAcesso } from "../seguranca/registro-de-acesso";
import { clienteSupabase } from "../supabase";
import { destinoDepoisDeEntrar } from "../volta-para-a-conta";
import { ERRO_INESPERADO_NA_CONTA, mensagemDoErroDeConta } from "./mensagens-de-conta";

/**
 * Ações das telas de conta: Entrar, Criar conta, Esqueci minha senha, o link dos e-mails,
 * Nova senha, Usar sem conta e Sair. Quem entra ainda não tem sessão, então o limite de pedidos é por IP
 * (10 em 5 minutos) e não passa por acaoProtegida. A senha nunca passa por aqui depois do
 * pedido: quem guarda e confere é o Supabase Auth.
 *
 * Entrar, Criar conta, Esqueci minha senha e os reenvios do link levam o token do CAPTCHA, que o
 * Supabase Auth confere. Cada entrada, falha, cadastro, pedido de nova senha, troca de senha e
 * saída vai para o registro de acesso.
 */

/** O que o formulário mostra depois de mandar (useActionState). */
export type EstadoDaConta = {
  erro?: string;
  erros?: ErrosDosCampos;
  /** O que a pessoa digitou (nunca a senha), para o campo não esvaziar depois de um erro. */
  valores?: { nome?: string; email?: string };
  /** Para onde foi o e-mail com o link: a tela troca para "Confira seu e-mail". */
  enviadoPara?: string;
  /** Entrou com um e-mail ainda não confirmado: a tela oferece mandar o link de novo. */
  faltaConfirmar?: boolean;
  /**
   * O link do e-mail venceu ou já foi usado: a tela troca o botão pelo caminho para pedir outro.
   * Nos outros erros (limite, internet), o link ainda vale e o botão fica.
   */
  linkVencido?: boolean;
};

/** Deu certo e a pessoa muda de página: o redirect fica fora do try (ele lança para funcionar). */
const PRONTO = "pronto";

type Trabalho = (supabase: SupabaseClient) => Promise<EstadoDaConta | typeof PRONTO>;

/** Origem, limite por IP e erros inesperados, iguais para todas as ações de conta. */
async function protegerPedido(valores: EstadoDaConta["valores"], trabalho: Trabalho) {
  try {
    await exigirMesmaOrigem();
    const supabase = await clienteSupabase();
    await exigirDentroDoLimiteComRegistro(supabase, "login", await ipDoPedido());
    return await trabalho(supabase);
  } catch (erro) {
    if (erro instanceof LimiteExcedido) return { erro: erro.message, valores };
    // Nova senha sem a sessão que o link abriu: o link venceu ou já foi usado.
    if (erro instanceof SemSessao) return { erro: mensagemDoErroDeConta("otp_expired"), valores };
    // Nunca a mensagem de um erro do Supabase Auth: ela pode trazer o e-mail digitado.
    console.error("Erro em ação de conta", descreverErro(erro));
    return { erro: ERRO_INESPERADO_NA_CONTA, valores };
  }
}

/**
 * O Supabase só recusa por "e-mail mandado há pouco" quando o e-mail tem conta: para um e-mail sem
 * conta ele responde que mandou. Mostrar a recusa revelaria quem está cadastrado, então ela vale
 * como envio, e o e-mail anterior continua valendo. Quem insiste demais esbarra no nosso limite
 * por IP, que não diz nada sobre o e-mail.
 */
function mandouHaPouco(error: AuthError): boolean {
  return error.code === "over_email_send_rate_limit";
}

/** Um campo do formulário como texto. Arquivo ou campo ausente viram texto vazio. */
function campo(formulario: FormData, nome: string): string {
  const valor = formulario.get(nome);
  return typeof valor === "string" ? valor : "";
}

/**
 * O token que a caixinha do CAPTCHA pôs no formulário. Sem token (ou com um que não parece token),
 * vai sem: com o CAPTCHA ligado, o Supabase recusa e a pessoa lê "A conferência de segurança não passou".
 */
function captchaDoFormulario(formulario: FormData): string | undefined {
  const token = tokenDoCaptcha.safeParse(campo(formulario, CAMPO_DO_CAPTCHA));
  return token.success ? token.data : undefined;
}

export async function entrar(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const campos = { email: campo(formulario, "email"), senha: campo(formulario, "senha") };
  const valores = { email: campos.email };
  const entrada = entradaNaConta.safeParse(campos);
  if (!entrada.success) return { erros: errosDosCampos(entrada.error), valores };

  const resultado = await protegerPedido(valores, async (supabase) => {
    const { email, senha } = entrada.data;
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: senha,
      options: { captchaToken: captchaDoFormulario(formulario) },
    });
    await registrarAcesso(supabase, error ? "login_falhou" : "login_ok");
    if (!error) {
      await esquecerUsoSemConta();
      return PRONTO;
    }
    // O Supabase só responde "falta confirmar" com a senha certa: não revela quem tem conta.
    return { erro: mensagemDoErroDeConta(error.code), valores, faltaConfirmar: error.code === "email_not_confirmed" };
  });
  if (resultado === PRONTO) redirect(await destinoDepoisDeEntrar());
  return resultado;
}

export async function criarConta(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const campos = {
    nome: campo(formulario, "nome"),
    email: campo(formulario, "email"),
    senha: campo(formulario, "senha"),
  };
  const valores = { nome: campos.nome, email: campos.email };
  const entrada = novaConta.safeParse(campos);
  if (!entrada.success) return { erros: errosDosCampos(entrada.error), valores };

  const resultado = await protegerPedido(valores, async (supabase) => {
    const { nome, email, senha } = entrada.data;
    // Com um e-mail que já tem conta, o Supabase responde igual e não manda nada:
    // a tela não revela quem está cadastrado.
    const { error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: { data: { nome }, captchaToken: captchaDoFormulario(formulario) },
    });
    if (error && !mandouHaPouco(error)) return { erro: mensagemDoErroDeConta(error.code), valores };
    if (!error) await registrarAcesso(supabase, "cadastro");
    return { enviadoPara: email };
  });
  return resultado === PRONTO ? {} : resultado;
}

/** "Reenviar" na tela "Confira seu e-mail" do cadastro. */
export async function reenviarConfirmacao(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const entrada = pedidoComEmail.safeParse({ email: campo(formulario, "email") });
  if (!entrada.success) return { erros: errosDosCampos(entrada.error) };

  const { email } = entrada.data;
  const resultado = await protegerPedido({ email }, async (supabase) => {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { captchaToken: captchaDoFormulario(formulario) },
    });
    if (error && !mandouHaPouco(error)) return { erro: mensagemDoErroDeConta(error.code), enviadoPara: email };
    return { enviadoPara: email };
  });
  return resultado === PRONTO ? {} : resultado;
}

/** "Esqueci minha senha": a resposta é a mesma tenha o e-mail conta ou não. */
export async function pedirNovaSenha(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const campos = { email: campo(formulario, "email") };
  const entrada = pedidoComEmail.safeParse(campos);
  if (!entrada.success) return { erros: errosDosCampos(entrada.error), valores: campos };

  const { email } = entrada.data;
  const resultado = await protegerPedido({ email }, async (supabase) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      captchaToken: captchaDoFormulario(formulario),
    });
    if (error && !mandouHaPouco(error)) return { erro: mensagemDoErroDeConta(error.code), valores: { email } };
    if (!error) await registrarAcesso(supabase, "recuperacao");
    return { enviadoPara: email };
  });
  return resultado === PRONTO ? {} : resultado;
}

/**
 * O botão da página aberta pelo link do e-mail. Confirmar por POST, e não ao abrir o link,
 * segue a regra "nada muda por GET" e não deixa um leitor de e-mail que abre links sozinho
 * gastar o link antes da pessoa.
 */
export async function confirmarLink(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const entrada = confirmacaoDeLink.safeParse({
    token_hash: campo(formulario, "token_hash"),
    tipo: campo(formulario, "tipo"),
  });
  if (!entrada.success) return { erro: mensagemDoErroDeConta("otp_expired"), linkVencido: true };

  const { token_hash, tipo } = entrada.data;
  const resultado = await protegerPedido({}, async (supabase) => {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: tipo === "senha" ? "recovery" : "email" });
    if (error) return { erro: mensagemDoErroDeConta(error.code), linkVencido: error.code === "otp_expired" };
    // O link abre a sessão: conta como uma entrada.
    await registrarAcesso(supabase, "login_ok");
    await esquecerUsoSemConta();
    return PRONTO;
  });
  if (resultado === PRONTO) redirect(tipo === "senha" ? "/nova-senha" : await destinoDepoisDeEntrar());
  return resultado;
}

/**
 * "Crie uma nova senha": só com a sessão que o link de "Esqueci minha senha" abriu. Salvou,
 * vai para o Início com o aviso "Senha trocada" (tela 13): a pessoa já entrou pelo link. Quem tinha
 * saído para entrar de novo antes de apagar a conta volta para Perfil e conta, como depois de entrar.
 */
export async function salvarNovaSenha(_anterior: EstadoDaConta, formulario: FormData): Promise<EstadoDaConta> {
  const entrada = novaSenha.safeParse({ senha: campo(formulario, "senha"), repetir: campo(formulario, "repetir") });
  if (!entrada.success) return { erros: errosDosCampos(entrada.error) };

  const resultado = await protegerPedido({}, async (supabase) => {
    await exigirUsuario(supabase);
    const { error } = await supabase.auth.updateUser({ password: entrada.data.senha });
    if (error) return { erro: mensagemDoErroDeConta(error.code) };
    await registrarAcesso(supabase, "senha_trocada");
    return PRONTO;
  });
  if (resultado === PRONTO) redirect(`${await destinoDepoisDeEntrar()}?aviso=senha-trocada`);
  return resultado;
}

/**
 * Sai só neste aparelho; as sessões abertas em outros continuam. Volta para Entrar, onde dá
 * para entrar de novo ou seguir sem conta. O redirecionamento de uma ação não passa pelo proxy,
 * então mandar para "/" mostraria o Início sem conta sem perguntar.
 */
export async function sair(): Promise<void> {
  await exigirMesmaOrigem();
  const supabase = await clienteSupabase();
  // Antes de sair, enquanto a sessão ainda diz quem é.
  await registrarSaida(supabase);
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}

/**
 * Só quem tem sessão vai para o registro, e dentro do limite de gravações da pessoa: sem isso, um
 * script chamando Sair em loop, com ou sem sessão, encheria a tabela. Sair funciona sempre; o que
 * o limite corta é só a linha no registro.
 */
async function registrarSaida(supabase: SupabaseClient): Promise<void> {
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims.sub;
  if (!usuarioId) return;
  try {
    await exigirDentroDoLimite("gravacao", usuarioId);
  } catch (erro) {
    if (!(erro instanceof LimiteExcedido)) {
      console.error("Sair: o limite de pedidos falhou.", descreverErro(erro));
    }
    return;
  }
  await registrarAcesso(supabase, "saida");
}

/** "Usar sem conta" em Entrar: guarda a escolha para o planejador abrir direto das próximas vezes. */
export async function usarSemConta(): Promise<void> {
  await exigirMesmaOrigem();
  await lembrarUsoSemConta();
  redirect("/");
}
