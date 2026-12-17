/**
 * A conversa continua quando a pessoa passa do painel do Início para a tela do Assistente e
 * volta. Ela fica só na memória desta aba: recarregar a página ou "Nova conversa" recomeçam, e
 * nada vai para o banco nem para o navegador (docs/plano-etapa-3.md, decisão 5).
 *
 * Só o navegador escreve aqui, num efeito depois de cada mensagem. No servidor o valor fica
 * sempre vazio, então a conversa de uma pessoa nunca aparece para outra.
 */
type ConversaGuardada<M> = { viagemId: string; mensagens: readonly M[] };

let guardada: ConversaGuardada<unknown> | null = null;

/**
 * A conversa desta aba para as férias, ou null. Uma pergunta que ficou sem resposta (a pessoa
 * trocou de tela enquanto a IA pensava) sai do fim, para o fio não terminar numa fala dela.
 */
export function conversaDaAba<M extends { autor: string }>(viagemId: string): M[] | null {
  if (guardada?.viagemId !== viagemId) return null;
  const mensagens = [...(guardada.mensagens as readonly M[])];
  while (mensagens.at(-1)?.autor === "pessoa") mensagens.pop();
  return mensagens.length > 0 ? mensagens : null;
}

export function guardarConversaDaAba<M>(viagemId: string, mensagens: readonly M[]) {
  guardada = { viagemId, mensagens };
}

/** Para os testes: começa cada um sem conversa. */
export function esquecerConversaDaAba() {
  guardada = null;
}
