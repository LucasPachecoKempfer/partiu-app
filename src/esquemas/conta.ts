import { z } from "zod";

/**
 * O que as telas de conta mandam ao servidor (Entrar, Criar conta, Esqueci minha senha, Nova senha).
 * A senha segue a mesma regra do Supabase Auth (supabase/config.jsonc): o servidor confere de novo,
 * mas assim a pessoa fica sabendo antes de mandar.
 */

export const TAMANHO_MINIMO_DA_SENHA = 10;
/** O bcrypt só usa os primeiros 72 bytes; acima disso a senha seria cortada sem aviso. */
const TAMANHO_MAXIMO_DA_SENHA = 72;

export const REGRA_DA_SENHA = `Pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres, com letras e números.`;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Confira o e-mail: ele precisa ter um @ e um domínio, como bia@exemplo.com." }))
  .pipe(z.string().max(254, { error: "Esse e-mail é longo demais." }));

/** Ao entrar não conferimos a regra: senhas antigas, de antes de uma regra nova, continuam valendo. */
const senhaParaEntrar = z.string().min(1, { error: "Escreva a sua senha." }).max(TAMANHO_MAXIMO_DA_SENHA);

const senhaNova = z
  .string()
  .min(TAMANHO_MINIMO_DA_SENHA, { error: REGRA_DA_SENHA })
  .max(TAMANHO_MAXIMO_DA_SENHA, { error: `Use no máximo ${TAMANHO_MAXIMO_DA_SENHA} caracteres.` })
  .regex(/\p{L}/u, { error: REGRA_DA_SENHA })
  .regex(/\d/, { error: REGRA_DA_SENHA });

export const entradaNaConta = z.object({ email, senha: senhaParaEntrar }).strict();

/** Apagar a conta pede o e-mail digitado; o servidor confere com o da sessão. */
export const confirmacaoParaApagar = z.object({ email }).strict();

export const novaConta = z
  .object({
    /** Como o Partiu chama a pessoa ("Boa tarde, Bia"). */
    nome: z.string().trim().min(1, { error: "Escreva como quer ser chamado." }).max(80, { error: "Use até 80 letras." }),
    email,
    senha: senhaNova,
  })
  .strict();

/** Só o e-mail: "Esqueci minha senha" e o "Reenviar" do link de confirmação. */
export const pedidoComEmail = z.object({ email }).strict();

export const novaSenha = z
  .object({ senha: senhaNova, repetir: z.string() })
  .strict()
  .refine((campos) => campos.senha === campos.repetir, {
    path: ["repetir"],
    error: "As duas senhas precisam ser iguais.",
  });

/**
 * O campo escondido onde a caixinha do CAPTCHA (Turnstile) põe o token, dentro do formulário.
 * Quem confere o token é o Supabase Auth: o servidor só repassa.
 */
export const CAMPO_DO_CAPTCHA = "captcha";

/** Um token do Turnstile tem até 2048 caracteres. Vazio ou fora disso não é repassado. */
export const tokenDoCaptcha = z.string().min(1).max(2048);

/** O link dos e-mails (supabase/templates): o tipo diz se confirma o cadastro ou abre a troca de senha. */
export const TIPOS_DE_LINK = ["cadastro", "senha"] as const;
export type TipoDeLink = (typeof TIPOS_DE_LINK)[number];

export const confirmacaoDeLink = z
  .object({
    token_hash: z.string().min(10).max(200).regex(/^[\w-]+$/),
    tipo: z.enum(TIPOS_DE_LINK),
  })
  .strict();

/** O código que o Supabase manda de volta depois do Google (`?code=`), trocado pela sessão. */
export const codigoDaVolta = z.string().min(10).max(200).regex(/^[\w-]+$/);

/** Por que a entrada com o Google voltou para Entrar (`/entrar?erro=...`). */
export const ERROS_DO_GOOGLE = ["google", "muitas-tentativas"] as const;
export type ErroDoGoogle = (typeof ERROS_DO_GOOGLE)[number];
export const erroDoGoogle = z.enum(ERROS_DO_GOOGLE);

/**
 * `/entrar?aviso=`: por que a pessoa chegou a Entrar. A conta foi apagada (Perfil e conta), a
 * pessoa saiu para entrar de novo antes de apagar, ou a sessão terminou sem a pessoa sair (o proxy
 * e o repositório remoto mandam para cá). Se ela terminou no meio de uma gravação, o aviso diz que a
 * mudança não entrou; no Salvar da tela Férias, diz o que não entrou: as férias, ou só o rascunho
 * que vinha depois delas (ou que talvez não tenha entrado, numa nova tentativa).
 */
export const avisoDeEntrar = z.enum([
  "conta-apagada",
  "sessao-acabou",
  "entre-de-novo",
  "mudanca-nao-entrou",
  "ferias-nao-entraram",
  "rascunho-nao-entrou",
  "rascunho-talvez-nao-entrou",
]);
export type AvisoDeEntrar = z.infer<typeof avisoDeEntrar>;

/** `?aviso=` no Início ou em Perfil e conta, para onde vai quem acabou de criar a nova senha. */
export const avisoDepoisDeEntrar = z.enum(["senha-trocada"]);

/** Os campos com problema e a primeira mensagem de cada um, para mostrar embaixo do campo. */
export type ErrosDosCampos = Partial<Record<string, string>>;

export function errosDosCampos(erro: z.ZodError): ErrosDosCampos {
  const erros: ErrosDosCampos = {};
  for (const problema of erro.issues) {
    const campo = String(problema.path[0] ?? "formulario");
    erros[campo] ??= problema.message;
  }
  return erros;
}
