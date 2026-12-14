import type { Resultado } from "@/servidor/acoes/protegida";
import { ENTRAR_COM_SESSAO_ACABADA } from "@/servidor/escolha-de-entrada";

export const SEM_CONEXAO = "Não deu para falar com o servidor. Confira a internet e tente de novo.";

/**
 * Chama uma ação de Perfil e conta sem deixar o botão travado: sem internet, ou com o servidor
 * fora do ar, a promessa rejeita em vez de devolver um Resultado, e aqui isso vira `null`.
 */
export async function pedirAoServidor<T>(acao: () => Promise<Resultado<T>>): Promise<Resultado<T> | null> {
  try {
    return await acao();
  } catch {
    return null;
  }
}

/**
 * O que fazer quando a ação não deu certo. Devolve a mensagem para a tela; sem sessão, leva para Entrar
 * com o aviso de que a sessão terminou, numa página nova (o layout precisa ler que não há sessão).
 * Com o limite estourado, a do servidor, que pede para esperar; nos outros casos, a da tela.
 */
export function tratarAFalha(resultado: Resultado<unknown> | null, daTela: string): string | null {
  if (!resultado) return SEM_CONEXAO;
  if (resultado.ok) return null;
  if (resultado.motivo === "sem_sessao") {
    window.location.assign(ENTRAR_COM_SESSAO_ACABADA);
    return null;
  }
  return resultado.motivo === "limite" ? resultado.erro : daTela;
}
