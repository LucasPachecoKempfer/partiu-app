import type { Repositorio } from "./tipos";

/**
 * Os métodos do repositório que só leem. Todo o resto conta como gravação, inclusive uma leitura
 * nova que alguém esqueça de pôr aqui, e assim quem trata as gravações à parte erra para o lado
 * seguro: o plano guardado (remoto/plano-guardado.ts) lê o plano de novo, e o aviso "Salvando…"
 * (gravacoes-em-andamento.ts) aparece numa leitura demorada. As duas coisas são inofensivas.
 */
export const LEITURAS: ReadonlySet<keyof Repositorio> = new Set<keyof Repositorio>([
  "viagemAtiva",
  "planoAtivo",
  "viagemAtivaComBloqueados",
  "listarViagens",
  "listarAtividades",
  "listarBloqueados",
]);
