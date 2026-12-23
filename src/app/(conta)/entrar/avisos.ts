import type { AvisoDeEntrar } from "@/esquemas/conta";

/** Por que a pessoa chegou a Entrar. `erro` é quando algo que ela fez não foi salvo. */
export type AvisoAoEntrar = { tipo: "informacao" | "erro"; texto: string };

/**
 * O que cada aviso diz. Os de algo que não foi salvo vêm como erro, em coral: a pessoa pode ter
 * perdido alguma coisa e talvez precise fazer de novo. Os outros só explicam por que ela está aqui.
 */
export const AVISO_AO_ENTRAR: Record<AvisoDeEntrar, AvisoAoEntrar> = {
  "conta-apagada": { tipo: "informacao", texto: "Sua conta foi apagada, com todas as viagens e atividades." },
  "sessao-acabou": { tipo: "informacao", texto: "Sua sessão terminou. Entre de novo para ver o plano da sua conta." },
  "entre-de-novo": {
    tipo: "informacao",
    texto: "Para apagar a conta, entre de novo. Depois, você volta para Perfil e conta.",
  },
  "mudanca-nao-entrou": {
    tipo: "erro",
    texto: "Sua sessão terminou e a última mudança não foi salva. Entre de novo e faça outra vez.",
  },
  "ferias-nao-entraram": {
    tipo: "erro",
    texto: "Sua sessão terminou antes de salvar as férias. Entre de novo e salve outra vez.",
  },
  "rascunho-nao-entrou": {
    tipo: "erro",
    texto:
      "Sua sessão terminou. As férias foram salvas, mas o rascunho não entrou no cronograma. Entre de novo e peça sugestões ao assistente do Início.",
  },
  "rascunho-talvez-nao-entrou": {
    tipo: "erro",
    texto:
      "Sua sessão terminou. As férias foram salvas, mas o rascunho pode não ter entrado no cronograma. Entre de novo e confira; o que faltar, peça ao assistente do Início.",
  },
};
