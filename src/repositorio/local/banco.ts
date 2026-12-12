/**
 * O banco do navegador (IndexedDB) do modo sem conta, com as mesmas três tabelas do Supabase.
 * Mudou a estrutura ou o formato dos dados? Suba VERSAO e acrescente um passo em `atualizar`, sem apagar os anteriores:
 * quem já usa o Partiu tem dados na versão antiga.
 */

import { ErroAoAbrir } from "../erros";

export const NOME_DO_BANCO = "partiu";
const VERSAO = 2;

export const TABELAS = {
  viagens: "viagens",
  atividades: "atividades",
  bloqueados: "turnos_bloqueados",
} as const;

export const INDICES = {
  porViagem: "por_viagem",
  turnoUnico: "turno_unico",
} as const;

function atualizar(transacao: IDBTransaction, versaoAnterior: number) {
  const banco = transacao.db;
  if (versaoAnterior < 1) {
    banco.createObjectStore(TABELAS.viagens, { keyPath: "id" });

    const atividades = banco.createObjectStore(TABELAS.atividades, { keyPath: "id" });
    atividades.createIndex(INDICES.porViagem, "viagem_id");

    const bloqueados = banco.createObjectStore(TABELAS.bloqueados, { keyPath: "id" });
    bloqueados.createIndex(INDICES.porViagem, "viagem_id");
    // Igual ao unique (viagem_id, data, turno) da migração do Supabase.
    bloqueados.createIndex(INDICES.turnoUnico, ["viagem_id", "data", "turno"], { unique: true });
  }
  if (versaoAnterior < 2) {
    trocarRotulosDosGostosPorChaves(transacao.objectStore(TABELAS.viagens));
  }
}

/**
 * Versão 2: os gostos passam do rótulo ("Comer bem") para a chave ("comer_bem"), para um rótulo
 * novo na tela não deixar as viagens salvas com um gosto que ela não reconhece. São os rótulos
 * da versão 1, escritos aqui de propósito: esta lista não acompanha os rótulos de hoje.
 */
const CHAVE_DO_GOSTO_NA_VERSAO_1 = new Map([
  ["Praia", "praia"],
  ["Trilha", "trilha"],
  ["Museus", "museus"],
  ["Comer bem", "comer_bem"],
  ["Vida noturna", "vida_noturna"],
  ["Compras", "compras"],
  ["Parques", "parques"],
]);

function trocarRotulosDosGostosPorChaves(viagens: IDBObjectStore) {
  const pedido = viagens.openCursor();
  pedido.onsuccess = () => {
    const cursor = pedido.result;
    if (!cursor) return; // passou por todas
    const viagem: { gostos?: string[] } = cursor.value;
    cursor.update({ ...viagem, gostos: chavesDosGostos(viagem.gostos ?? []) });
    cursor.continue();
  };
}

/** Só os que a tela oferecia na versão 1: outro texto não tinha como ter sido marcado. */
function chavesDosGostos(rotulos: readonly string[]): string[] {
  return rotulos.flatMap((rotulo) => {
    const chave = CHAVE_DO_GOSTO_NA_VERSAO_1.get(rotulo);
    return chave ? [chave] : [];
  });
}

/**
 * Quanto esperar o banco abrir antes de desistir. Abrir leva bem menos de um segundo; passar
 * disso quase sempre é outra aba do Partiu segurando o banco, e a tela avisa para fechá-la.
 */
export const TEMPO_LIMITE_PARA_ABRIR = 8000;

/**
 * Abre o banco. `aoFechar` avisa quando a conexão deixa de servir (outra aba atualizou a
 * estrutura ou o navegador fechou o banco), para quem guardou a conexão abrir outra.
 * Se o banco não responder em `tempoLimite` milissegundos, desiste com o motivo "outra_aba",
 * em vez de deixar a tela carregando para sempre.
 */
export function abrirBanco(
  fabrica: IDBFactory,
  nome: string,
  aoFechar: () => void,
  tempoLimite = TEMPO_LIMITE_PARA_ABRIR,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let desistiu = false;
    const relogio = setTimeout(() => {
      desistiu = true;
      reject(new ErroAoAbrir("outra_aba", "O plano salvo não respondeu a tempo."));
    }, tempoLimite);

    let pedido: IDBOpenDBRequest;
    try {
      pedido = fabrica.open(nome, VERSAO);
    } catch (erro) {
      // Alguns navegadores recusam na hora, sem pedido (armazenamento bloqueado).
      clearTimeout(relogio);
      reject(erro);
      return;
    }

    // Na atualização, o pedido traz a transação que pode mexer na estrutura e nos dados.
    pedido.onupgradeneeded = (evento) => {
      if (pedido.transaction) atualizar(pedido.transaction, evento.oldVersion);
    };
    pedido.onsuccess = () => {
      clearTimeout(relogio);
      const banco = pedido.result;
      // Abriu depois que a tela já mostrou o erro: solta o banco, para não segurar outra aba.
      if (desistiu) {
        banco.close();
        return;
      }
      // Outra aba abriu uma versão mais nova: solta o banco para ela poder atualizar.
      banco.onversionchange = () => {
        banco.close();
        aoFechar();
      };
      // O navegador também pode fechar sozinho (limpar dados do site, falta de espaço).
      banco.onclose = aoFechar;
      resolve(banco);
    };
    pedido.onerror = () => {
      clearTimeout(relogio);
      reject(pedido.error);
    };
    // "blocked" é só um aviso: outra aba ainda usa a versão antiga. Como toda aba do Partiu
    // solta o banco no versionchange (acima), a abertura continua e termina sozinha.
    pedido.onblocked = () => console.warn("Esperando outra aba do Partiu soltar o plano salvo.");
  });
}

/**
 * Transforma um pedido do IndexedDB em Promise.
 * O IndexedDB não sabe o tipo do que guarda, então quem chama diz: `esperar<Viagem[]>(...)`.
 * Ninguém confere esse tipo: é uma promessa de quem chama.
 */
export function esperar<Resultado>(pedido: IDBRequest): Promise<Resultado> {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

/** Termina quando a transação grava tudo (ou falha sem gravar nada). */
export function concluir(transacao: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transacao.oncomplete = () => resolve();
    transacao.onerror = () => reject(transacao.error);
    transacao.onabort = () => reject(transacao.error ?? new Error("Gravação cancelada"));
  });
}
