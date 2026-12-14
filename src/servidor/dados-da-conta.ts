import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { nomeDaPessoa } from "./nome-da-pessoa";
import { ErroNoBanco } from "./plano/erro-no-banco";
import { lerTodasAsLinhas } from "./plano/todas-as-linhas";

type Linha = Record<string, unknown>;

/** Uma viagem com o que é dela: os turnos ocupados e as atividades, inclusive as apagadas. */
type ViagemComTudo = Linha & { turnos_ocupados: Linha[]; atividades: Linha[] };

/**
 * O arquivo de "Baixar meus dados" (LGPD): tudo o que o Partiu guarda da pessoa. Na conta, o que o
 * Criar conta e o Google mandaram ao Supabase Auth (nome, foto), e o nome que o app usa, do
 * cadastro ou do Google. O registro de acesso vai junto, só as linhas da pessoa (decidido pelo
 * Lucas em 14/12/2026): entradas, saídas e falhas, com IP e navegador, dos últimos 90 dias.
 */
export type DadosDaConta = {
  gerado_em: string;
  conta: {
    email: string | null;
    criada_em: string | null;
    nome: unknown;
    tamanho_do_texto: unknown;
    formas_de_entrar: unknown;
    dados_do_cadastro: Linha;
  };
  viagens: ViagemComTudo[];
  registro_de_acesso: Linha[];
};

/**
 * Lê com o cliente da sessão, então a RLS só devolve o que é da pessoa: não há filtro por dono
 * aqui que um erro pudesse esquecer. As apagadas com Desfazer (apagado_em) vão junto: ainda estão
 * guardadas, então são dados da pessoa. As tabelas vêm em páginas de 1.000 linhas, para um plano
 * grande não sair cortado.
 */
export async function lerDadosDaConta(supabase: SupabaseClient): Promise<DadosDaConta> {
  const [usuario, perfil, viagens, atividades, turnosOcupados, registroDeAcesso] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("perfil").select("nome, tamanho_texto").maybeSingle(),
    lerTodasAsLinhas<Linha>((de, ate) => supabase.from("viagem").select("*").order("criado_em").order("id").range(de, ate)),
    lerTodasAsLinhas<Linha>((de, ate) =>
      supabase.from("atividade").select("*").order("criado_em").order("id").range(de, ate),
    ),
    lerTodasAsLinhas<Linha>((de, ate) =>
      supabase.from("turno_bloqueado").select("*").order("data").order("id").range(de, ate),
    ),
    // Só as colunas que a pessoa pode ler: o id e o dono não dizem nada a ela. Sem o id, a ordem é
    // só a hora, em microssegundos, e cada evento é gravado num pedido diferente: não empata.
    lerTodasAsLinhas<Linha>((de, ate) =>
      supabase.from("registro_acesso").select("evento, ip, agente, criado_em").order("criado_em").range(de, ate),
    ),
  ]);
  if (usuario.error) throw usuario.error;
  const linhaDoPerfil = conferir<Linha | null>(perfil);
  const { user } = usuario.data;

  return {
    gerado_em: new Date().toISOString(),
    conta: {
      email: user.email ?? null,
      criada_em: user.created_at ?? null,
      nome: linhaDoPerfil?.nome ?? nomeDaPessoa(user.user_metadata),
      tamanho_do_texto: linhaDoPerfil?.tamanho_texto ?? null,
      formas_de_entrar: user.app_metadata.providers ?? null,
      dados_do_cadastro: user.user_metadata ?? {},
    },
    viagens: viagens.map((viagem) => ({
      ...viagem,
      turnos_ocupados: turnosOcupados.filter((turno) => turno.viagem_id === viagem.id),
      atividades: atividades.filter((atividade) => atividade.viagem_id === viagem.id),
    })),
    registro_de_acesso: registroDeAcesso,
  };
}

function conferir<T>({ data, error }: { data: unknown; error: PostgrestError | null }): T {
  if (error) throw new ErroNoBanco(error);
  return data as T;
}
