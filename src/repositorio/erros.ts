/**
 * Por que o plano salvo não abriu. Cada motivo pede uma saída diferente na tela
 * (ErroAoAbrirPlano), então o erro de verdade fica no console e a tela mostra só o motivo.
 *
 * - armazenamento_bloqueado: janela anônima ou armazenamento do site desligado.
 * - outra_aba: o banco não respondeu a tempo, em geral porque outra aba do Partiu o segura.
 * - versao_mais_nova: o plano foi salvo por uma versão mais nova do Partiu (esta aba é antiga).
 * - servidor: com conta, o servidor não respondeu ou recusou a leitura (sem internet, sessão vencida).
 * - desconhecido: qualquer outra coisa.
 */
export type MotivoDoErroAoAbrir =
  | "armazenamento_bloqueado"
  | "outra_aba"
  | "versao_mais_nova"
  | "servidor"
  | "desconhecido";

/** Um erro que já sabe o motivo, para os casos que o próprio repositório descobre. */
export class ErroAoAbrir extends Error {
  constructor(
    readonly motivo: MotivoDoErroAoAbrir,
    mensagem: string,
    opcoes?: ErrorOptions,
  ) {
    super(mensagem, opcoes);
    this.name = "ErroAoAbrir";
  }
}

/**
 * Com conta, o servidor recusou a gravação porque a sessão acabou. A sessão é conferida antes de
 * tocar no banco, então nada foi gravado nesta chamada; quem chamou pode dizer o que não entrou
 * (tela Férias).
 */
export class SessaoAcabou extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "SessaoAcabou";
  }
}

/**
 * O motivo de uma falha ao abrir. Os nomes vêm do IndexedDB: VersionError quando o banco
 * salvo é de uma versão mais nova; SecurityError e InvalidStateError quando o navegador
 * não deixa usar o armazenamento (o Firefox antigo, em janela anônima, dava InvalidStateError).
 */
export function motivoDoErro(erro: unknown): MotivoDoErroAoAbrir {
  if (erro instanceof ErroAoAbrir) return erro.motivo;
  const nome = nomeDoErro(erro);
  if (nome === "VersionError") return "versao_mais_nova";
  if (nome === "SecurityError" || nome === "InvalidStateError") return "armazenamento_bloqueado";
  return "desconhecido";
}

/** O IndexedDB rejeita com DOMException, que nem todo navegador antigo faz herdar de Error. */
function nomeDoErro(erro: unknown): string | null {
  if (typeof erro !== "object" || erro === null || !("name" in erro)) return null;
  return typeof erro.name === "string" ? erro.name : null;
}
