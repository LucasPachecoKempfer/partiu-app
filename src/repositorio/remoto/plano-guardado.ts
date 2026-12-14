import type { PlanoAtivo, Repositorio } from "../tipos";

/**
 * Por quanto tempo o plano lido vale sem perguntar de novo ao servidor. Trocar de aba (Início,
 * Cronograma, Férias) abria a tela com uma ida ao servidor cada vez; dentro deste prazo, abre na
 * hora. Uma mudança feita em outro aparelho aparece depois dele, ou ao recarregar a página.
 */
export const VALIDADE_DO_PLANO_EM_MS = 60_000;

/**
 * As leituras: só elas usam o plano guardado ou passam direto. Todo o resto é gravação e esquece
 * o plano guardado, inclusive um método novo que alguém esqueça de pôr aqui: na dúvida, lê de novo.
 */
const LEITURAS: ReadonlySet<keyof Repositorio> = new Set<keyof Repositorio>([
  "viagemAtiva",
  "planoAtivo",
  "viagemAtivaComBloqueados",
  "listarViagens",
  "listarAtividades",
  "listarBloqueados",
]);

type Metodo = (...argumentos: unknown[]) => Promise<unknown>;

/**
 * O repositório com conta, guardando o último plano lido no navegador (só na memória da página).
 * Duas telas que leem ao mesmo tempo esperam a mesma leitura. Qualquer gravação esquece o plano,
 * e a próxima tela lê de novo: as telas atualizam o que mostram sozinhas, mas o plano guardado não.
 * Cada tela recebe uma cópia, para nenhuma mexer no que a outra vai ler.
 */
export function comPlanoGuardado(repositorio: Repositorio, agora: () => number = Date.now): Repositorio {
  let guardado: { plano: Promise<PlanoAtivo | null>; lidoEm: number } | null = null;

  function planoRecente(): Promise<PlanoAtivo | null> | null {
    return guardado && agora() - guardado.lidoEm < VALIDADE_DO_PLANO_EM_MS ? guardado.plano : null;
  }

  function lerPlano(): Promise<PlanoAtivo | null> {
    const recente = planoRecente();
    if (recente) return recente;
    const leitura = { plano: repositorio.planoAtivo(), lidoEm: agora() };
    guardado = leitura;
    // Uma leitura que falhou não fica guardada: a próxima tela tenta de novo.
    leitura.plano.catch(() => {
      if (guardado === leitura) guardado = null;
    });
    return leitura.plano;
  }

  /** Esquece o plano antes e depois: uma leitura feita durante a gravação também não vale. */
  function gravacao(original: Metodo): Metodo {
    return async (...argumentos) => {
      guardado = null;
      try {
        return await original(...argumentos);
      } finally {
        guardado = null;
      }
    };
  }

  const metodos = Object.entries(repositorio).map(([nome, original]) => [
    nome,
    LEITURAS.has(nome as keyof Repositorio) ? original : gravacao(original as Metodo),
  ]);

  return {
    ...(Object.fromEntries(metodos) as Repositorio),
    planoAtivo: async () => structuredClone(await lerPlano()),
    async viagemAtivaComBloqueados() {
      const recente = planoRecente();
      if (!recente) return repositorio.viagemAtivaComBloqueados();
      const plano = await recente;
      return plano && structuredClone({ viagem: plano.viagem, bloqueados: plano.bloqueados });
    },
  };
}
