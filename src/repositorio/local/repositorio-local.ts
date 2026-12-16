import { porDataETurno } from "@/dominio/turnos";
import { atividadeEntrada, type AtividadeEntrada } from "@/esquemas/atividade";
import { turnoBloqueadoEntrada, type TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { viagemEntrada, type ViagemEntrada } from "@/esquemas/viagem";
import { ErroAoAbrir } from "../erros";
import { montarPlanoAtivo, montarViagemComBloqueados } from "../plano-ativo";
import type { Atividade, Repositorio, TurnoBloqueado, Viagem } from "../tipos";
import { abrirBanco, concluir, esperar, INDICES, NOME_DO_BANCO, TABELAS } from "./banco";

export type OpcoesRepositorioLocal = {
  /** Nos testes entra o fake-indexeddb; no navegador, o indexedDB de verdade. */
  fabrica?: IDBFactory;
  nomeDoBanco?: string;
  /** Relógio, para os testes controlarem criado_em, feita_em e apagado_em. */
  agora?: () => Date;
  /** Quanto esperar o banco abrir, em milissegundos (TEMPO_LIMITE_PARA_ABRIR). */
  tempoLimite?: number;
};

export type RepositorioLocal = Repositorio & {
  /** Fecha a conexão (é o que acontece quando a aba fecha). */
  fechar(): void;
  /** Apaga o plano inteiro deste navegador, de uma vez: depois que ele subiu para a conta. */
  esvaziar(): Promise<void>;
};

/**
 * Modo sem conta: o plano fica salvo só neste navegador, no IndexedDB.
 * Tudo passa pelos mesmos esquemas Zod do servidor antes de gravar, para o plano
 * subir para a conta quando houver conta, sem surpresa.
 */
export function criarRepositorioLocal(opcoes: OpcoesRepositorioLocal = {}): RepositorioLocal {
  const nomeDoBanco = opcoes.nomeDoBanco ?? NOME_DO_BANCO;
  const agora = () => (opcoes.agora?.() ?? new Date()).toISOString();
  let conexao: Promise<IDBDatabase> | null = null;

  // ---------------------------------------------------------------------------
  // Acesso ao banco
  // ---------------------------------------------------------------------------

  function abrir(): Promise<IDBDatabase> {
    const fabrica = opcoes.fabrica ?? globalThis.indexedDB;
    if (!fabrica) {
      const semBanco = new ErroAoAbrir("armazenamento_bloqueado", "O plano sem conta só funciona no navegador.");
      return Promise.reject(semBanco);
    }
    if (conexao) return conexao;

    const aoFechar = () => {
      // A conexão fechou (outra aba atualizou o banco, ou o navegador fechou):
      // esquece esta para a próxima chamada abrir outra, em vez de falhar para sempre.
      if (conexao === novaConexao) conexao = null;
    };
    const novaConexao: Promise<IDBDatabase> = abrirBanco(
      fabrica,
      nomeDoBanco,
      aoFechar,
      opcoes.tempoLimite,
    ).catch((erro) => {
      if (conexao === novaConexao) conexao = null; // deixa tentar de novo na próxima chamada
      throw erro;
    });
    conexao = novaConexao;
    return novaConexao;
  }

  async function lerTodos<Registro>(tabela: string, viagemId?: string): Promise<Registro[]> {
    const banco = await abrir();
    const tabelaAberta = banco.transaction(tabela, "readonly").objectStore(tabela);
    const pedido = viagemId
      ? tabelaAberta.index(INDICES.porViagem).getAll(viagemId)
      : tabelaAberta.getAll();
    return esperar<Registro[]>(pedido);
  }

  /** Grava tudo ou nada: se o trabalho falhar no meio, nada do que ele fez fica salvo. */
  async function gravar<Resultado>(
    tabelas: string[],
    trabalho: (transacao: IDBTransaction) => Promise<Resultado>,
  ): Promise<Resultado> {
    const banco = await abrir();
    const transacao = banco.transaction(tabelas, "readwrite");
    const gravacaoTerminada = concluir(transacao);
    try {
      const resultado = await trabalho(transacao);
      await gravacaoTerminada;
      return resultado;
    } catch (erro) {
      // O abort abaixo também rejeita gravacaoTerminada; este catch evita um "unhandled
      // rejection". O erro que importa, e que sobe, é o do trabalho.
      gravacaoTerminada.catch(() => {});
      desfazer(transacao);
      throw erro;
    }
  }

  function desfazer(transacao: IDBTransaction) {
    try {
      transacao.abort();
    } catch {
      // A transação já tinha terminado (em geral desfeita pelo próprio IndexedDB
      // depois de um pedido com erro).
    }
  }

  async function buscarViagem(transacao: IDBTransaction, id: string): Promise<Viagem> {
    const viagem = await esperar<Viagem | undefined>(
      transacao.objectStore(TABELAS.viagens).get(id),
    );
    if (!viagem) throw new Error("Viagem não encontrada.");
    return viagem;
  }

  // ---------------------------------------------------------------------------
  // Regras que valem na hora de gravar
  // ---------------------------------------------------------------------------

  function exigirDataNaViagem(viagem: Viagem, data: string) {
    if (!dentroDaViagem(viagem, data)) throw new Error("A data precisa estar dentro da viagem.");
  }

  /** Uma viagem nova nasce ativa se nenhuma outra estiver ativa; senão espera a pessoa ativar. */
  async function deveNascerAtiva(transacao: IDBTransaction): Promise<boolean> {
    const viagens = await esperar<Viagem[]>(transacao.objectStore(TABELAS.viagens).getAll());
    return !viagens.some((viagem) => viagem.ativa);
  }

  /**
   * Datas mudaram: atividades de fora vão para "Se der tempo" e turnos ocupados de fora somem.
   * Cópias de "Repetir todo dia" de fora saem do plano: são a mesma atividade repetida, e o
   * Se der tempo ficaria cheio de itens iguais. As dos dias que continuam na viagem ficam.
   */
  async function ajustarAsNovasDatas(transacao: IDBTransaction, viagem: Viagem, momento: string) {
    const atividades = transacao.objectStore(TABELAS.atividades);
    const daViagem = await esperar<Atividade[]>(
      atividades.index(INDICES.porViagem).getAll(viagem.id),
    );
    for (const atividade of daViagem) {
      if (atividade.data && !dentroDaViagem(viagem, atividade.data)) {
        const ajustada = atividade.serie_id
          ? tirarDoPlano(atividade, momento)
          : mandarParaSeDerTempo(atividade, momento);
        await esperar(atividades.put(ajustada));
      }
    }

    const bloqueados = transacao.objectStore(TABELAS.bloqueados);
    const bloqueios = await esperar<TurnoBloqueado[]>(
      bloqueados.index(INDICES.porViagem).getAll(viagem.id),
    );
    for (const bloqueio of bloqueios) {
      if (!dentroDaViagem(viagem, bloqueio.data)) {
        await esperar(bloqueados.delete(bloqueio.id));
      }
    }
  }

  /**
   * Os turnos ocupados da viagem passam a ser `bloqueios` (um por dia e turno).
   * Confere tudo antes de apagar qualquer coisa; um bloqueio inválido derruba a gravação inteira.
   */
  async function substituirBloqueios(
    transacao: IDBTransaction,
    viagem: Viagem,
    bloqueios: TurnoBloqueadoEntrada[],
  ) {
    for (const bloqueio of bloqueios) {
      if (bloqueio.viagem_id !== viagem.id) throw new Error("Turno ocupado de outra viagem.");
      exigirDataNaViagem(viagem, bloqueio.data);
    }

    // Apaga todos antes de gravar: o mesmo dia e turno pode voltar com outro id, e a tabela
    // não aceita dois bloqueios iguais (índice turno_unico).
    const bloqueados = transacao.objectStore(TABELAS.bloqueados);
    const atuais = await esperar<TurnoBloqueado[]>(
      bloqueados.index(INDICES.porViagem).getAll(viagem.id),
    );
    for (const atual of atuais) {
      await esperar(bloqueados.delete(atual.id));
    }
    for (const bloqueio of umPorTurno(bloqueios)) {
      await esperar(bloqueados.put({ ...bloqueio, motivo: bloqueio.motivo ?? null }));
    }
  }

  /** Uma id que não existe derruba a lista inteira: nada fica meio apagado. */
  async function marcarApagadas(ids: string[], apagada: boolean): Promise<void> {
    await gravar([TABELAS.atividades], async (transacao) => {
      const atividades = transacao.objectStore(TABELAS.atividades);
      const momento = agora();
      for (const id of ids) {
        const atividade = await esperar<Atividade | undefined>(atividades.get(id));
        if (!atividade) throw new Error("Atividade não encontrada.");

        const apagadoEm = apagada ? (atividade.apagado_em ?? momento) : null;
        await esperar(
          atividades.put({ ...atividade, apagado_em: apagadoEm, atualizado_em: momento }),
        );
      }
    });
  }

  async function marcarComoFicouParaTras(ids: string[]): Promise<Atividade[]> {
    return gravar([TABELAS.atividades], async (transacao) => {
      const atividades = transacao.objectStore(TABELAS.atividades);
      const momento = agora();
      const marcadas: Atividade[] = [];
      for (const id of new Set(ids)) {
        const atividade = await esperar<Atividade | undefined>(atividades.get(id));
        if (!atividade || atividade.estado !== "planejada" || !atividade.data || atividade.apagado_em) continue;
        const marcada: Atividade = { ...atividade, estado: "ficou_para_tras", atualizado_em: momento };
        await esperar(atividades.put(marcada));
        marcadas.push(marcada);
      }
      return marcadas;
    });
  }

  /** Confere e grava uma atividade dentro da transação de quem chamou. */
  async function gravarAtividade(transacao: IDBTransaction, dados: AtividadeEntrada, momento: string) {
    const viagem = await buscarViagem(transacao, dados.viagem_id);
    if (dados.data) exigirDataNaViagem(viagem, dados.data);

    const atividades = transacao.objectStore(TABELAS.atividades);
    const anterior = await esperar<Atividade | undefined>(atividades.get(dados.id));
    if (anterior && anterior.viagem_id !== dados.viagem_id) {
      throw new Error("Essa atividade é de outra viagem.");
    }

    const atividade: Atividade = {
      ...dados,
      // De onde veio vale só na criação, como no banco: editar uma atividade do rascunho não a
      // torna manual.
      origem: anterior ? anterior.origem ?? "manual" : dados.origem ?? "manual",
      sugestao_id: anterior ? anterior.sugestao_id ?? null : dados.sugestao_id ?? null,
      feita_em: quandoFoiFeita(dados, anterior, momento),
      criado_em: anterior?.criado_em ?? momento,
      atualizado_em: momento,
      apagado_em: anterior?.apagado_em ?? null,
    };
    await esperar(atividades.put(atividade));
    return atividade;
  }

  /** Valida todas antes de abrir a transação: uma inválida e nenhuma é gravada. */
  async function salvarVarias(entradas: AtividadeEntrada[]): Promise<Atividade[]> {
    const lista = entradas.map((entrada) => atividadeEntrada.parse(entrada));

    return gravar([TABELAS.viagens, TABELAS.atividades], async (transacao) => {
      const momento = agora();
      const salvas: Atividade[] = [];
      for (const dados of lista) {
        salvas.push(await gravarAtividade(transacao, dados, momento));
      }
      return salvas;
    });
  }

  // ---------------------------------------------------------------------------
  // O que as telas usam (interface Repositorio)
  // ---------------------------------------------------------------------------

  const repositorioLocal: RepositorioLocal = {
    fechar() {
      conexao?.then((banco) => banco.close()).catch(() => {});
      conexao = null;
    },

    async esvaziar() {
      const tabelas = [TABELAS.viagens, TABELAS.atividades, TABELAS.bloqueados];
      await gravar(tabelas, async (transacao) => {
        for (const tabela of tabelas) await esperar(transacao.objectStore(tabela).clear());
      });
    },

    async viagemAtiva() {
      const viagens = await lerTodos<Viagem>(TABELAS.viagens);
      return viagens.find((viagem) => viagem.ativa) ?? null;
    },

    planoAtivo: () => montarPlanoAtivo(repositorioLocal),
    viagemAtivaComBloqueados: () => montarViagemComBloqueados(repositorioLocal),

    async listarViagens() {
      const viagens = await lerTodos<Viagem>(TABELAS.viagens);
      return viagens.sort((primeira, segunda) =>
        segunda.criado_em.localeCompare(primeira.criado_em),
      ); // mais nova primeiro
    },

    async salvarViagem(entrada: ViagemEntrada, substituirTurnosBloqueados?: TurnoBloqueadoEntrada[]) {
      const dados = viagemEntrada.parse(entrada);
      const bloqueios = substituirTurnosBloqueados?.map((bloqueio) =>
        turnoBloqueadoEntrada.parse(bloqueio),
      );
      const tabelas = [TABELAS.viagens, TABELAS.atividades, TABELAS.bloqueados];

      return gravar(tabelas, async (transacao) => {
        const viagens = transacao.objectStore(TABELAS.viagens);
        const anterior = await esperar<Viagem | undefined>(viagens.get(dados.id));
        const momento = agora();

        const viagem: Viagem = {
          ...dados,
          ativa: anterior ? anterior.ativa : await deveNascerAtiva(transacao),
          criado_em: anterior?.criado_em ?? momento,
          atualizado_em: momento,
        };
        await esperar(viagens.put(viagem));

        if (anterior && mudouDeDatas(anterior, viagem)) {
          await ajustarAsNovasDatas(transacao, viagem, momento);
        }
        // undefined: os turnos ocupados ficam como estão. Lista (até vazia): passam a ser ela.
        if (bloqueios) {
          await substituirBloqueios(transacao, viagem, bloqueios);
        }
        return viagem;
      });
    },

    async ativarViagem(id: string) {
      await gravar([TABELAS.viagens], async (transacao) => {
        const tabela = transacao.objectStore(TABELAS.viagens);
        const viagens = await esperar<Viagem[]>(tabela.getAll());
        if (!viagens.some((viagem) => viagem.id === id)) throw new Error("Viagem não encontrada.");

        const momento = agora();
        for (const viagem of viagens) {
          const ativa = viagem.id === id;
          if (viagem.ativa !== ativa) {
            await esperar(tabela.put({ ...viagem, ativa, atualizado_em: momento }));
          }
        }
      });
    },

    async listarAtividades(viagemId: string) {
      const atividades = await lerTodos<Atividade>(TABELAS.atividades, viagemId);
      return atividades
        .filter((atividade) => !atividade.apagado_em)
        .sort((primeira, segunda) => primeira.criado_em.localeCompare(segunda.criado_em)); // na ordem em que entraram
    },

    async salvarAtividade(entrada: AtividadeEntrada) {
      const [salva] = await salvarVarias([entrada]);
      return salva;
    },

    salvarAtividades: salvarVarias,

    apagarAtividades: (ids: string[]) => marcarApagadas(ids, true),
    desfazerApagar: (ids: string[]) => marcarApagadas(ids, false),
    marcarComoFicouParaTras,

    async listarBloqueados(viagemId: string) {
      const bloqueios = await lerTodos<TurnoBloqueado>(TABELAS.bloqueados, viagemId);
      return bloqueios.sort(porDataETurno);
    },

    async bloquearTurno(entrada: TurnoBloqueadoEntrada) {
      const dados = turnoBloqueadoEntrada.parse(entrada);

      return gravar([TABELAS.viagens, TABELAS.bloqueados], async (transacao) => {
        const viagem = await buscarViagem(transacao, dados.viagem_id);
        exigirDataNaViagem(viagem, dados.data);

        const bloqueados = transacao.objectStore(TABELAS.bloqueados);
        const jaBloqueado = await esperar<TurnoBloqueado | undefined>(
          bloqueados.index(INDICES.turnoUnico).get([dados.viagem_id, dados.data, dados.turno]),
        );
        // Bloquear de novo o mesmo turno só troca o motivo.
        const bloqueio: TurnoBloqueado = { ...(jaBloqueado ?? dados), motivo: dados.motivo ?? null };
        await esperar(bloqueados.put(bloqueio));
        return bloqueio;
      });
    },

    async desbloquearTurno(id: string) {
      await gravar([TABELAS.bloqueados], async (transacao) => {
        await esperar(transacao.objectStore(TABELAS.bloqueados).delete(id));
      });
    },
  };
  return repositorioLocal;
}

// -----------------------------------------------------------------------------
// Funções puras de apoio
// -----------------------------------------------------------------------------

function dentroDaViagem(viagem: Viagem, data: string): boolean {
  return data >= viagem.data_inicio && data <= viagem.data_fim;
}

function mudouDeDatas(antes: Viagem, depois: Viagem): boolean {
  return antes.data_inicio !== depois.data_inicio || antes.data_fim !== depois.data_fim;
}

/**
 * Tira a data e o turno. O turno vira o preferido (se ainda não havia um), para o aviso de
 * turno livre sugerir o mesmo turno. "Ficou para trás" volta a planejada: fora das datas,
 * não existe mais um dia que tenha passado.
 */
function mandarParaSeDerTempo(atividade: Atividade, momento: string): Atividade {
  return {
    ...atividade,
    data: null,
    turno: null,
    turno_preferido: atividade.turno_preferido ?? atividade.turno ?? null,
    estado: atividade.estado === "ficou_para_tras" ? "planejada" : atividade.estado,
    atualizado_em: momento,
  };
}

/** Marca como apagada, como a lixeira. Uma que já estava apagada fica com a data de antes. */
function tirarDoPlano(atividade: Atividade, momento: string): Atividade {
  if (atividade.apagado_em) return atividade;
  return { ...atividade, apagado_em: momento, atualizado_em: momento };
}

/** Um bloqueio por dia e turno (a tabela não aceita dois iguais); fica o primeiro da lista. */
function umPorTurno(bloqueios: TurnoBloqueadoEntrada[]): TurnoBloqueadoEntrada[] {
  const vistos = new Set<string>();
  return bloqueios.filter((bloqueio) => {
    const chave = `${bloqueio.data} ${bloqueio.turno}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

/** Marcar como feita grava o momento; editar depois não muda; desmarcar limpa. */
function quandoFoiFeita(
  dados: AtividadeEntrada,
  anterior: Atividade | undefined,
  momento: string,
): string | null {
  if (dados.estado !== "feita") return null;
  if (anterior?.estado === "feita" && anterior.feita_em) return anterior.feita_em;
  return momento;
}
