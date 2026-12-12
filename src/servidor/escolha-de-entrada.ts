/**
 * A primeira tela é Entrar (prancha 02): ali a pessoa entra na conta, cria uma ou escolhe
 * "Usar sem conta". Quem escolhe seguir sem conta ganha este cookie e não volta mais para Entrar.
 * Sem regra de servidor aqui: o proxy e a ação de "Usar sem conta" usam este arquivo.
 */
export const COOKIE_SEM_CONTA = "partiu-sem-conta";

/** Um ano: a escolha vale até a pessoa limpar os dados do navegador. */
export const DURACAO_DA_ESCOLHA_EM_SEGUNDOS = 60 * 60 * 24 * 365;

/** Telas do planejador. As de conta, o guia visual e a página 404 abrem sem a escolha. */
const PAGINAS_DO_PLANEJADOR = ["/cronograma", "/destinos", "/ferias"];

export function ehPaginaDoPlanejador(caminho: string): boolean {
  if (caminho === "/") return true;
  return PAGINAS_DO_PLANEJADOR.some((pagina) => caminho === pagina || caminho.startsWith(`${pagina}/`));
}

type Visita = {
  caminho: string;
  temSessao: boolean;
  escolheuSemConta: boolean;
};

/** Quem ainda não entrou nem escolheu seguir sem conta vai para Entrar antes de abrir o planejador. */
export function precisaPassarPorEntrar({ caminho, temSessao, escolheuSemConta }: Visita): boolean {
  if (temSessao || escolheuSemConta) return false;
  return ehPaginaDoPlanejador(caminho);
}
