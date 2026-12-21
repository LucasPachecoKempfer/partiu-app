/**
 * Leitura e gravação no localStorage que nunca quebram a tela. O navegador pode recusar o
 * armazenamento, e aí o localStorage lança um erro: bloqueado (cookies bloqueados para o site,
 * modo privado de alguns navegadores), em qualquer acesso; com a cota cheia, só na gravação. Quem
 * usa estas funções segue sem o que estava guardado, e cabe a quem chama manter na memória o que
 * não conseguiu gravar.
 */

// Avisa uma vez por mensagem, chave e tipo de erro: a leitura do tamanho do texto roda a cada
// renderização e encheria o console. O tipo entra na conta para que um erro diferente na mesma
// chave (a cota cheia depois de liberar os cookies) também apareça.
const avisosJaMostrados = new Set<string>();

function avisarUmaVez(mensagem: string, chave: string, erro: unknown) {
  const tipoDoErro = erro instanceof Error ? erro.name : typeof erro;
  const chaveDoAviso = `${mensagem} ${chave} ${tipoDoErro}`;
  if (avisosJaMostrados.has(chaveDoAviso)) return;
  avisosJaMostrados.add(chaveDoAviso);
  console.warn(mensagem, chave, erro);
}

/** O texto guardado na chave, ou null quando não há nada ou o navegador recusa o armazenamento. */
export function lerDoNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch (erro) {
    avisarUmaVez("Não deu para ler o que estava guardado neste navegador", chave, erro);
    return null;
  }
}

/** Guarda o texto na chave e diz se conseguiu; se o navegador recusar, avisa no console. */
export function guardarNoNavegador(chave: string, valor: string): boolean {
  try {
    localStorage.setItem(chave, valor);
    return true;
  } catch (erro) {
    avisarUmaVez("Não deu para guardar neste navegador", chave, erro);
    return false;
  }
}
