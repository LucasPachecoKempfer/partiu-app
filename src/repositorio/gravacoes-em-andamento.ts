import { LEITURAS } from "./leituras";
import type { Repositorio } from "./tipos";

// Quantas gravações do plano ainda não voltaram, para o aviso "Salvando…"
// (src/componentes/AvisoSalvando.tsx). Com conta, cada gravação vai ao servidor, e com a internet
// lenta, sem o aviso, o toque parece não ter pegado. Fica fora do React porque o repositório é um
// só para a página inteira, criado fora das telas (./index.ts).
let emAndamento = 0;
const ouvintes = new Set<() => void>();

// O "Ficou para trás" das 4h grava sozinho, sem ninguém ter tocado em nada, e o aviso existe para
// responder a um toque.
const SEM_AVISO: ReadonlySet<keyof Repositorio> = new Set<keyof Repositorio>(["marcarComoFicouParaTras"]);

type Metodo = (...argumentos: unknown[]) => Promise<unknown>;

function mudarContagem(passo: 1 | -1) {
  emAndamento += passo;
  for (const ouvinte of ouvintes) ouvinte();
}

/** Para o useSyncExternalStore: chama o ouvinte a cada gravação que começa ou termina. */
export function assinarGravacoes(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function haGravacaoEmAndamento(): boolean {
  return emAndamento > 0;
}

/**
 * O mesmo repositório, contando cada gravação do começo até voltar, tenha dado certo ou não.
 * O que é leitura está em ./leituras.ts; o resto conta. Conta também os métodos que o repositório
 * tenha além dos de Repositorio (o local tem fechar e esvaziar), que viram assíncronos: quem
 * precisar deles usa o repositório sem este embrulho, como a migração faz.
 */
export function comGravacoesContadas(repositorio: Repositorio): Repositorio {
  function contada(original: Metodo): Metodo {
    return async (...argumentos) => {
      mudarContagem(1);
      try {
        return await original(...argumentos);
      } finally {
        mudarContagem(-1);
      }
    };
  }

  const metodos = Object.entries(repositorio).map(([nome, original]) => {
    const metodo = nome as keyof Repositorio;
    return [nome, LEITURAS.has(metodo) || SEM_AVISO.has(metodo) ? original : contada(original as Metodo)];
  });
  return Object.fromEntries(metodos) as Repositorio;
}
