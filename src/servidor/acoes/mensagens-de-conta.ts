import { avisoDepoisDeEntrar, REGRA_DA_SENHA, type ErroDoGoogle } from "@/esquemas/conta";

/**
 * O que a pessoa lê quando o Supabase Auth recusa um pedido. Os códigos vêm de `AuthError.code`.
 * Nenhuma mensagem diz se um e-mail tem conta: quem tenta e-mails alheios não descobre nada. Por
 * isso "e-mail mandado há pouco" não tem mensagem: as ações de conta tratam essa recusa como envio.
 */
const MENSAGEM_DO_CODIGO: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Falta confirmar o seu e-mail. Procure o link que mandamos na sua caixa de entrada.",
  weak_password: REGRA_DA_SENHA,
  same_password: "A nova senha precisa ser diferente da atual.",
  otp_expired: "Esse link venceu ou já foi usado. Peça outro.",
  over_request_rate_limit: "Muitas tentativas. Espere um pouco e tente de novo.",
  user_banned: "Essa conta está bloqueada. Fale com a gente.",
  captcha_failed: "A conferência de segurança não passou. Recarregue a página e tente de novo.",
};

/** O aviso em Entrar quando a entrada com o Google não deu certo. */
export const MENSAGEM_DO_ERRO_DO_GOOGLE: Record<ErroDoGoogle, string> = {
  google: "Não deu para entrar com o Google. Tente de novo.",
  "muitas-tentativas": MENSAGEM_DO_CODIGO.over_request_rate_limit,
};

/**
 * O aviso que o Início e Perfil e conta mostram pelo `?aviso=` (src/componentes/AvisoDaPagina.tsx).
 * Um valor que não está na lista não mostra nada: o texto do aviso nunca vem do endereço.
 */
export function mensagemDoAvisoDepoisDeEntrar(parametro: unknown): string | undefined {
  const aviso = avisoDepoisDeEntrar.safeParse(parametro);
  if (!aviso.success) return undefined;
  return { "senha-trocada": "Senha trocada." }[aviso.data];
}

export const ERRO_INESPERADO_NA_CONTA = "Não deu para continuar agora. Tente de novo em instantes.";

export function mensagemDoErroDeConta(codigo: string | undefined): string {
  return (codigo && MENSAGEM_DO_CODIGO[codigo]) || ERRO_INESPERADO_NA_CONTA;
}
