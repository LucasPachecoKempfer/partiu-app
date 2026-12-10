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

/**
 * Abre o banco. `aoFechar` avisa quando a conexão deixa de servir (outra aba atualizou a
 * estrutura ou o navegador fechou o banco), para quem guardou a conexão abrir outra.
 */
export function abrirBanco(
  fabrica: IDBFactory,
  nome: string,
  aoFechar: () => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = fabrica.open(nome, VERSAO);
    pedido.onupgradeneeded = (evento) => atualizar(pedido.result, evento.oldVersion);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      // Outra aba abriu uma versão mais nova: solta o banco para ela poder atualizar.
      banco.onversionchange = () => {
        banco.close();
        aoFechar();
      };
      // O navegador também pode fechar sozinho (limpar dados do site, falta de espaço).
      banco.onclose = aoFechar;
      resolve(banco);
    };
    pedido.onerror = () => reject(pedido.error);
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
