import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { ErroNoBanco } from "./plano/erro-no-banco";
import { lerTodasAsLinhas } from "./plano/todas-as-linhas";

type Linha = Record<string, unknown>;

/** Uma viagem com o que é dela: os turnos ocupados e as atividades, inclusive as apagadas. */
type ViagemComTudo = Linha & { turnos_ocupados: Linha[]; atividades: Linha[] };

/**
 * O arquivo de "Baixar meus dados" (LGPD): tudo o que o Partiu guarda da pessoa, menos o registro
 * de acesso, que ninguém lê pelo app (só eventos de entrada, com IP e navegador, por 90 dias).
 */
export type DadosDaConta = {
  gerado_em: string;
  conta: { email: string | null; criada_em: string | null; nome: unknown; tamanho_do_texto: unknown };
  viagens: ViagemComTudo[];
};

/**
 * Lê com o cliente da sessão, então a RLS só devolve o que é da pessoa: não há filtro por dono
 * aqui que um erro pudesse esquecer. As apagadas com Desfazer (apagado_em) vão junto: ainda estão
 * guardadas, então são dados da pessoa. As tabelas vêm em páginas de 1.000 linhas, para um plano
 * grande não sair cortado.
 */
export async function lerDadosDaConta(supabase: SupabaseClient): Promise<DadosDaConta> {
  const [usuario, perfil, viagens, atividades, turnosOcupados] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("perfil").select("nome, tamanho_texto").maybeSingle(),
    lerTodasAsLinhas<Linha>((de, ate) => supabase.from("viagem").select("*").order("criado_em").order("id").range(de, ate)),
    lerTodasAsLinhas<Linha>((de, ate) =>
      supabase.from("atividade").select("*").order("criado_em").order("id").range(de, ate),
    ),
    lerTodasAsLinhas<Linha>((de, ate) =>
      supabase.from("turno_bloqueado").select("*").order("data").order("id").range(de, ate),
    ),
  ]);
  if (usuario.error) throw usuario.error;
  const linhaDoPerfil = conferir<Linha | null>(perfil);

  return {
    gerado_em: new Date().toISOString(),
    conta: {
      email: usuario.data.user.email ?? null,
      criada_em: usuario.data.user.created_at ?? null,
      nome: linhaDoPerfil?.nome ?? null,
      tamanho_do_texto: linhaDoPerfil?.tamanho_texto ?? null,
    },
    viagens: viagens.map((viagem) => ({
      ...viagem,
      turnos_ocupados: turnosOcupados.filter((turno) => turno.viagem_id === viagem.id),
      atividades: atividades.filter((atividade) => atividade.viagem_id === viagem.id),
    })),
  };
}

function conferir<T>({ data, error }: { data: unknown; error: PostgrestError | null }): T {
  if (error) throw new ErroNoBanco(error);
  return data as T;
}
