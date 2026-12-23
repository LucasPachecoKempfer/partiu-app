import type { AvisoDeEntrar } from "@/esquemas/conta";

/**
 * A primeira tela é Entrar (prancha 02): ali a pessoa entra na conta, cria uma ou escolhe
 * "Usar sem conta". Quem escolhe seguir sem conta ganha este cookie e não volta mais para Entrar.
 * Sem regra de servidor aqui: o proxy e a ação de "Usar sem conta" usam este arquivo.
 */
export const COOKIE_SEM_CONTA = "partiu-sem-conta";

/** Um ano: a escolha vale até a pessoa limpar os dados do navegador. */
export const DURACAO_DA_ESCOLHA_EM_SEGUNDOS = 60 * 60 * 24 * 365;

/** Telas do planejador. As de conta, o guia visual e a página 404 abrem sem a escolha. */
const PAGINAS_DO_PLANEJADOR = ["/cronograma", "/destinos", "/ferias", "/assistente"];

export function ehPaginaDoPlanejador(caminho: string): boolean {
  if (caminho === "/") return true;
  return PAGINAS_DO_PLANEJADOR.some((pagina) => caminho === pagina || caminho.startsWith(`${pagina}/`));
}

/** Entrar com um aviso que diz por que a pessoa chegou ali (`?aviso=` em src/esquemas/conta.ts). */
export function entrarComAviso(aviso: AvisoDeEntrar): string {
  return `/entrar?aviso=${aviso}`;
}

/** Entrar com o aviso de que a sessão terminou. */
export const ENTRAR_COM_SESSAO_ACABADA = entrarComAviso("sessao-acabou");

/**
 * Se o pedido trouxe os cookies da sessão do Supabase (`sb-<projeto>-auth-token`, às vezes em
 * pedaços .0, .1). O cookie do verificador do PKCE, que só diz que alguém começou a entrar com o
 * Google, não conta.
 */
export function trouxeCookieDeSessao(nomesDosCookies: readonly string[]): boolean {
  return nomesDosCookies.some(
    (nome) => nome.startsWith("sb-") && nome.includes("-auth-token") && !nome.endsWith("-code-verifier"),
  );
}

type Visita = {
  caminho: string;
  temSessao: boolean;
  /** O pedido trouxe os cookies de uma sessão, mas ela não vale mais (venceu ou foi encerrada). */
  sessaoAcabou: boolean;
  escolheuSemConta: boolean;
};

/**
 * Para onde mandar antes de abrir o planejador, ou null para abrir:
 * - quem ainda não entrou nem escolheu seguir sem conta vai para Entrar;
 * - quem tinha sessão e ela acabou sem a pessoa sair (troca de senha em outro aparelho, por
 *   exemplo) vai para Entrar com o aviso, mesmo que um dia tenha usado sem conta: abrir o modo sem
 *   conta mostraria o plano vazio do navegador, e o da conta pareceria perdido.
 */
export function paraOndeAntesDoPlanejador({ caminho, temSessao, sessaoAcabou, escolheuSemConta }: Visita): string | null {
  if (temSessao || !ehPaginaDoPlanejador(caminho)) return null;
  if (sessaoAcabou) return ENTRAR_COM_SESSAO_ACABADA;
  return escolheuSemConta ? null : "/entrar";
}
