import { atividadeEntrada, type AtividadeEntrada } from "@/esquemas/atividade";
import { turnoBloqueadoEntrada, type TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { viagemEntrada, type ViagemEntrada } from "@/esquemas/viagem";
import { TURNOS } from "@/dominio/tipos";
import type { Atividade, Repositorio, TurnoBloqueado, Viagem } from "../tipos";
import { abrirBanco, concluir, esperar, INDICES, NOME_DO_BANCO, TABELAS } from "./banco";

export type OpcoesRepositorioLocal = {
  /** Nos testes entra o fake-indexeddb; no navegador, o indexedDB de verdade. */
  fabrica?: IDBFactory;
  nomeDoBanco?: string;
  /** Relógio, para os testes controlarem criado_em, feita_em e apagado_em. */
  agora?: () => Date;
};

export type RepositorioLocal = Repositorio & {
  /** Fecha a conexão (é o que acontece quando a aba fecha). */
  fechar(): void;
};

/**
 * Modo sem conta: o plano fica salvo só neste navegador, no IndexedDB.
 * Tudo passa pelos mesmos esquemas Zod do servidor antes de gravar, para o plano
 * subir para a conta na etapa 2 sem surpresa.
 */
export function criarRepositorioLocal(opcoes: OpcoesRepositorioLocal = {}): RepositorioLocal {
  const nome = opcoes.nomeDoBanco ?? NOME_DO_BANCO;
  const agora = () => (opcoes.agora?.() ?? new Date()).toISOString();
  let conexao: Promise<IDBDatabase> | null = null;

  function abrir(): Promise<IDBDatabase> {
    const fabrica = opcoes.fabrica ?? globalThis.indexedDB;
    if (!fabrica) {
      return Promise.reject(new Error("O plano sem conta só funciona no navegador."));
    }
    conexao ??= abrirBanco(fabrica, nome).catch((erro) => {
      conexao = null; // deixa tentar de novo na próxima chamada
      throw erro;
    });
    return conexao;
  }

  async function ler<T>(tabela: string, consulta: (t: IDBObjectStore) => IDBRequest): Promise<T> {
    const banco = await abrir();
    return esperar(consulta(banco.transaction(tabela, "readonly").objectStore(tabela)));
  }

  /** Grava tudo ou nada: se o trabalho falhar no meio, a transação é desfeita. */
  async function gravar<T>(tabelas: string[], trabalho: (tx: IDBTransaction) => Promise<T>): Promise<T> {
    const banco = await abrir();
    const tx = banco.transaction(tabelas, "readwrite");
    const fim = concluir(tx);
    try {
      const resultado = await trabalho(tx);
      await fim;
      return resultado;
    } catch (erro) {
      fim.catch(() => {});
      try {
        tx.abort();
      } catch {
        // já tinha sido desfeita
      }
      throw erro;
    }
  }

  async function viagemDe(tx: IDBTransaction, id: string): Promise<Viagem> {
    const viagem = (await esperar(tx.objectStore(TABELAS.viagens).get(id))) as Viagem | undefined;
    if (!viagem) throw new Error("Viagem não encontrada.");
    return viagem;
  }

  function dentroDaViagem(viagem: Pick<Viagem, "data_inicio" | "data_fim">, data: string) {
    return data >= viagem.data_inicio && data <= viagem.data_fim;
  }

  async function marcarApagada(id: string, apagado: boolean): Promise<void> {
    await gravar([TABELAS.atividades], async (tx) => {
      const tabela = tx.objectStore(TABELAS.atividades);
      const atividade = (await esperar(tabela.get(id))) as Atividade | undefined;
      if (!atividade) throw new Error("Atividade não encontrada.");
      const momento = agora();
      await esperar(
        tabela.put({
          ...atividade,
          apagado_em: apagado ? (atividade.apagado_em ?? momento) : null,
          atualizado_em: momento,
        }),
      );
    });
  }

  return {
    fechar() {
      conexao?.then((banco) => banco.close()).catch(() => {});
      conexao = null;
    },

    async viagemAtiva() {
      const viagens = await ler<Viagem[]>(TABELAS.viagens, (t) => t.getAll());
      return viagens.find((v) => v.ativa) ?? null;
    },

    async listarViagens() {
      const viagens = await ler<Viagem[]>(TABELAS.viagens, (t) => t.getAll());
      return viagens.sort((a, b) => b.criado_em.localeCompare(a.criado_em));
    },

    async salvarViagem(entrada: ViagemEntrada) {
      const dados = viagemEntrada.parse(entrada);
      return gravar([TABELAS.viagens, TABELAS.atividades, TABELAS.bloqueados], async (tx) => {
        const viagens = tx.objectStore(TABELAS.viagens);
        const anterior = (await esperar(viagens.get(dados.id))) as Viagem | undefined;
        const momento = agora();

        // A primeira viagem já nasce ativa; as seguintes esperam "ativar".
        const ativa = anterior
          ? anterior.ativa
          : !((await esperar(viagens.getAll())) as Viagem[]).some((v) => v.ativa);
        const viagem: Viagem = {
          ...dados,
          ativa,
          criado_em: anterior?.criado_em ?? momento,
          atualizado_em: momento,
        };
        await esperar(viagens.put(viagem));

        const mudouDatas =
          anterior &&
          (anterior.data_inicio !== viagem.data_inicio || anterior.data_fim !== viagem.data_fim);
        if (mudouDatas) {
          // O que ficou fora das novas datas vai para "Se der tempo", guardando o turno como preferido.
          const atividades = tx.objectStore(TABELAS.atividades);
          const lista = (await esperar(
            atividades.index(INDICES.porViagem).getAll(viagem.id),
          )) as Atividade[];
          for (const a of lista) {
            if (!a.data || dentroDaViagem(viagem, a.data)) continue;
            await esperar(
              atividades.put({
                ...a,
                data: null,
                turno: null,
                turno_preferido: a.turno_preferido ?? a.turno ?? null,
                estado: a.estado === "ficou_para_tras" ? "planejada" : a.estado,
                atualizado_em: momento,
              }),
            );
          }
          // Bloqueio fora das datas não serve para nada.
          const bloqueados = tx.objectStore(TABELAS.bloqueados);
          const bloqueios = (await esperar(
            bloqueados.index(INDICES.porViagem).getAll(viagem.id),
          )) as TurnoBloqueado[];
          for (const b of bloqueios) {
            if (!dentroDaViagem(viagem, b.data)) await esperar(bloqueados.delete(b.id));
          }
        }
        return viagem;
      });
    },

    async ativarViagem(id: string) {
      await gravar([TABELAS.viagens], async (tx) => {
        const tabela = tx.objectStore(TABELAS.viagens);
        const viagens = (await esperar(tabela.getAll())) as Viagem[];
        if (!viagens.some((v) => v.id === id)) throw new Error("Viagem não encontrada.");
        const momento = agora();
        for (const v of viagens) {
          const ativa = v.id === id;
          if (v.ativa !== ativa) await esperar(tabela.put({ ...v, ativa, atualizado_em: momento }));
        }
      });
    },

    async listarAtividades(viagemId: string) {
      const lista = await ler<Atividade[]>(TABELAS.atividades, (t) =>
        t.index(INDICES.porViagem).getAll(viagemId),
      );
      return lista
        .filter((a) => !a.apagado_em)
        .sort((a, b) => a.criado_em.localeCompare(b.criado_em));
    },

    async salvarAtividade(entrada: AtividadeEntrada) {
      const dados = atividadeEntrada.parse(entrada);
      return gravar([TABELAS.viagens, TABELAS.atividades], async (tx) => {
        const viagem = await viagemDe(tx, dados.viagem_id);
        if (dados.data && !dentroDaViagem(viagem, dados.data)) {
          throw new Error("A data precisa estar dentro da viagem.");
        }
        const tabela = tx.objectStore(TABELAS.atividades);
        const anterior = (await esperar(tabela.get(dados.id))) as Atividade | undefined;
        if (anterior && anterior.viagem_id !== dados.viagem_id) {
          throw new Error("Essa atividade é de outra viagem.");
        }
        const momento = agora();
        const feitaAntes = anterior?.estado === "feita" ? anterior.feita_em : null;
        const atividade: Atividade = {
          ...dados,
          feita_em: dados.estado === "feita" ? (feitaAntes ?? momento) : null,
          criado_em: anterior?.criado_em ?? momento,
          atualizado_em: momento,
          apagado_em: anterior?.apagado_em ?? null,
        };
        await esperar(tabela.put(atividade));
        return atividade;
      });
    },

    apagarAtividade: (id: string) => marcarApagada(id, true),
    desfazerApagar: (id: string) => marcarApagada(id, false),

    async listarBloqueados(viagemId: string) {
      const lista = await ler<TurnoBloqueado[]>(TABELAS.bloqueados, (t) =>
        t.index(INDICES.porViagem).getAll(viagemId),
      );
      return lista.sort(
        (a, b) =>
          a.data.localeCompare(b.data) || TURNOS.indexOf(a.turno) - TURNOS.indexOf(b.turno),
      );
    },

    async bloquearTurno(entrada: TurnoBloqueadoEntrada) {
      const dados = turnoBloqueadoEntrada.parse(entrada);
      return gravar([TABELAS.viagens, TABELAS.bloqueados], async (tx) => {
        const viagem = await viagemDe(tx, dados.viagem_id);
        if (!dentroDaViagem(viagem, dados.data)) {
          throw new Error("A data precisa estar dentro da viagem.");
        }
        const tabela = tx.objectStore(TABELAS.bloqueados);
        const existente = (await esperar(
          tabela.index(INDICES.turnoUnico).get([dados.viagem_id, dados.data, dados.turno]),
        )) as TurnoBloqueado | undefined;
        const bloqueio: TurnoBloqueado = existente
          ? { ...existente, motivo: dados.motivo ?? null }
          : { ...dados, motivo: dados.motivo ?? null };
        await esperar(tabela.put(bloqueio));
        return bloqueio;
      });
    },

    async desbloquearTurno(id: string) {
      await gravar([TABELAS.bloqueados], async (tx) => {
        await esperar(tx.objectStore(TABELAS.bloqueados).delete(id));
      });
    },
  };
}
