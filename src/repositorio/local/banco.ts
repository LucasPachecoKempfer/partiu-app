/**
 * O banco do navegador (IndexedDB) do modo sem conta, com as mesmas três tabelas do Supabase.
 * Mudou a estrutura? Suba VERSAO e acrescente um passo em `atualizar`, sem apagar os anteriores:
 * quem já usa o Partiu tem dados na versão antiga.
 */

export const NOME_DO_BANCO = "partiu";
const VERSAO = 1;

export const TABELAS = {
  viagens: "viagens",
  atividades: "atividades",
  bloqueados: "turnos_bloqueados",
} as const;

export const INDICES = {
  porViagem: "por_viagem",
  turnoUnico: "turno_unico",
} as const;

function atualizar(banco: IDBDatabase, versaoAnterior: number) {
  if (versaoAnterior < 1) {
    banco.createObjectStore(TABELAS.viagens, { keyPath: "id" });

    const atividades = banco.createObjectStore(TABELAS.atividades, { keyPath: "id" });
    atividades.createIndex(INDICES.porViagem, "viagem_id");

    const bloqueados = banco.createObjectStore(TABELAS.bloqueados, { keyPath: "id" });
    bloqueados.createIndex(INDICES.porViagem, "viagem_id");
    // Igual ao unique (viagem_id, data, turno) da migração do Supabase.
    bloqueados.createIndex(INDICES.turnoUnico, ["viagem_id", "data", "turno"], { unique: true });
  }
}

export function abrirBanco(fabrica: IDBFactory, nome = NOME_DO_BANCO): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(nome, VERSAO);
    pedido.onupgradeneeded = (evento) => atualizar(pedido.result, evento.oldVersion);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      // Outra aba abriu uma versão mais nova: solta o banco para ela poder atualizar.
      banco.onversionchange = () => banco.close();
      resolve(banco);
    };
    pedido.onerror = () => reject(pedido.error);
    pedido.onblocked = () =>
      reject(new Error("Feche as outras abas do Partiu para atualizar o plano salvo."));
  });
}

/** Transforma um pedido do IndexedDB em Promise. */
export function esperar<T>(pedido: IDBRequest<T>): Promise<T> {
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
