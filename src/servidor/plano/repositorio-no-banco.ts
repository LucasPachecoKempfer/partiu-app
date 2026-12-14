import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { atividadeEntrada, type AtividadeEntrada } from "@/esquemas/atividade";
import { turnoBloqueadoEntrada, type TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { viagemEntrada, type ViagemEntrada } from "@/esquemas/viagem";
import type {
  Atividade,
  PlanoAtivo,
  Repositorio,
  TurnoBloqueado,
  Viagem,
  ViagemComBloqueados,
} from "@/repositorio/tipos";
import {
  COLUNAS_DA_ATIVIDADE,
  COLUNAS_DA_VIAGEM,
  COLUNAS_DO_BLOQUEIO,
  paraAtividade,
  paraBloqueio,
  paraViagem,
} from "./linhas";
import { ErroNoBanco } from "./erro-no-banco";
import { lerTodasAsLinhas } from "./todas-as-linhas";

/**
 * O plano com conta, no Supabase: a mesma interface do repositório do navegador, rodando no
 * servidor com o cliente da sessão da pessoa, então a RLS vale em tudo. As gravações são funções
 * do Postgres (supabase/migrations/20261213000000_gravacoes_do_plano.sql), que gravam tudo ou nada.
 * Tudo passa pelos mesmos esquemas Zod do navegador antes de chegar ao banco.
 *
 * No app, quem chama são as ações de servidor (src/servidor/acoes/plano.ts), depois de conferir
 * origem, sessão, limite de pedidos e posse. `usuarioId` vem da sessão, nunca do pedido.
 */
export function criarRepositorioNoBanco(supabase: SupabaseClient, usuarioId: string): Repositorio {
  /** Uma função do Postgres; a resposta já vem no formato da tabela. */
  async function chamar<Linha>(funcao: string, argumentos: Record<string, unknown>): Promise<Linha> {
    const { data, error } = await supabase.rpc(funcao, argumentos);
    if (error) throw new ErroNoBanco(error);
    return data as Linha;
  }

  /** As consultas sem o tipo das tabelas (o projeto não gera tipos do banco): a conversão fica em linhas.ts. */
  function conferir<Linha>({ data, error }: { data: unknown; error: PostgrestError | null }): Linha {
    if (error) throw new ErroNoBanco(error);
    return data as Linha;
  }

  async function viagemAtiva(): Promise<Viagem | null> {
    const linha = conferir<Viagem | null>(
      await supabase
        .from("viagem")
        .select(COLUNAS_DA_VIAGEM)
        .eq("dono_id", usuarioId)
        .eq("ativa", true)
        .maybeSingle(),
    );
    return linha ? paraViagem(linha) : null;
  }

  /** Atividades da viagem, sem as apagadas, na ordem em que entraram. Uma viagem longa passa de 1.000. */
  async function listarAtividades(viagemId: string): Promise<Atividade[]> {
    const linhas = await lerTodasAsLinhas<Atividade>((de, ate) =>
      supabase
        .from("atividade")
        .select(COLUNAS_DA_ATIVIDADE)
        .eq("viagem_id", viagemId)
        .is("apagado_em", null)
        .order("criado_em")
        .order("id") // as cópias de "Repetir todo dia" entram no mesmo instante
        .range(de, ate),
    );
    return linhas.map(paraAtividade);
  }

  /** Até três por dia: numa viagem de um ano, passa de 1.000. */
  async function listarBloqueados(viagemId: string): Promise<TurnoBloqueado[]> {
    const linhas = await lerTodasAsLinhas<TurnoBloqueado>((de, ate) =>
      supabase
        .from("turno_bloqueado")
        .select(COLUNAS_DO_BLOQUEIO)
        .eq("viagem_id", viagemId)
        .order("data")
        .order("turno") // a ordem do tipo turno no banco: manhã, tarde, noite (um por dia e turno)
        .range(de, ate),
    );
    return linhas.map(paraBloqueio);
  }

  /**
   * O plano ativo numa ida só ao banco (supabase/migrations/20261215000000_ler_plano_ativo.sql),
   * em vez de ler a viagem e depois, com a id dela, as atividades e os turnos ocupados.
   */
  async function lerPlanoAtivo(comAtividades: boolean) {
    type Lido = { viagem: Viagem; atividades: Atividade[] | null; bloqueados: TurnoBloqueado[] } | null;
    const lido = await chamar<Lido>("ler_plano_ativo", { com_atividades: comAtividades });
    if (!lido) return null;
    return {
      viagem: paraViagem(lido.viagem),
      atividades: (lido.atividades ?? []).map(paraAtividade),
      bloqueados: lido.bloqueados.map(paraBloqueio),
    };
  }

  async function salvarAtividades(entradas: AtividadeEntrada[]): Promise<Atividade[]> {
    const atividades = entradas.map((entrada) => atividadeEntrada.parse(entrada));
    const salvas = await chamar<Atividade[]>("salvar_atividades", { atividades });
    return salvas.map(paraAtividade);
  }

  async function marcarApagadas(ids: string[], apagada: boolean): Promise<void> {
    await chamar("marcar_atividades_apagadas", { ids, apagada });
  }

  const repositorioNoBanco: Repositorio = {
    viagemAtiva,
    planoAtivo: (): Promise<PlanoAtivo | null> => lerPlanoAtivo(true),
    async viagemAtivaComBloqueados(): Promise<ViagemComBloqueados | null> {
      const plano = await lerPlanoAtivo(false);
      return plano && { viagem: plano.viagem, bloqueados: plano.bloqueados };
    },

    async listarViagens() {
      const linhas = conferir<Viagem[]>(
        await supabase
          .from("viagem")
          .select(COLUNAS_DA_VIAGEM)
          .eq("dono_id", usuarioId)
          .order("criado_em", { ascending: false }), // mais nova primeiro
      );
      return linhas.map(paraViagem);
    },

    async salvarViagem(entrada: ViagemEntrada, substituirTurnosBloqueados?: TurnoBloqueadoEntrada[]) {
      const viagem = viagemEntrada.parse(entrada);
      const bloqueios = substituirTurnosBloqueados?.map((bloqueio) => turnoBloqueadoEntrada.parse(bloqueio));
      // Sem a lista, o argumento nem vai: a função entende que os turnos ocupados ficam como estão.
      const argumentos = bloqueios ? { entrada: viagem, bloqueios } : { entrada: viagem };
      return paraViagem(await chamar<Viagem>("salvar_viagem", argumentos));
    },

    async ativarViagem(id: string) {
      await chamar("ativar_viagem", { id_da_viagem: id });
    },

    listarAtividades,

    async salvarAtividade(entrada: AtividadeEntrada) {
      const [salva] = await salvarAtividades([entrada]);
      return salva;
    },

    salvarAtividades,
    apagarAtividades: (ids: string[]) => marcarApagadas(ids, true),
    desfazerApagar: (ids: string[]) => marcarApagadas(ids, false),

    async marcarComoFicouParaTras(ids: string[]) {
      const marcadas = await chamar<Atividade[]>("marcar_ficou_para_tras", { ids });
      return marcadas.map(paraAtividade);
    },

    listarBloqueados,

    async bloquearTurno(entrada: TurnoBloqueadoEntrada) {
      const bloqueio = turnoBloqueadoEntrada.parse(entrada);
      return paraBloqueio(await chamar<TurnoBloqueado>("bloquear_turno", { entrada: bloqueio }));
    },

    async desbloquearTurno(id: string) {
      conferir(await supabase.from("turno_bloqueado").delete().eq("id", id));
    },
  };
  return repositorioNoBanco;
}
