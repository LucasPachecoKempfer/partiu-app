"use server";

import { z } from "zod";
import { atividadeEntrada } from "@/esquemas/atividade";
import { id } from "@/esquemas/comum";
import { turnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { viagemEntrada } from "@/esquemas/viagem";
import { criarRepositorioNoBanco } from "../plano/repositorio-no-banco";
import { exigirViagensDoUsuario } from "../seguranca/posse";
import { acaoProtegida, type ContextoDaAcao } from "./protegida";

/**
 * O plano com conta, como o navegador o alcança (src/repositorio/remoto). Cada ação passa por
 * acaoProtegida (origem, sessão, limite de pedidos, Zod) e, quando recebe uma viagem, confere que
 * ela é da pessoa antes de tocar no banco. Depois disso a RLS confere de novo, linha por linha.
 */

/** "Repetir todo dia" faz no máximo 366 cópias; nenhuma tela manda mais que isso de uma vez. */
const MAXIMO_POR_PEDIDO = 400;

const semEntrada = z.undefined();
const listaDeIds = z.array(id).min(1).max(MAXIMO_POR_PEDIDO);
const listaDeAtividades = z.array(atividadeEntrada).min(1).max(MAXIMO_POR_PEDIDO);
const viagemComTurnosOcupados = z
  .object({
    viagem: viagemEntrada,
    // Sem a lista, os turnos ocupados ficam como estão (veja salvarViagem em src/repositorio/tipos.ts).
    bloqueios: z.array(turnoBloqueadoEntrada).max(3 * MAXIMO_POR_PEDIDO).optional(),
  })
  .strict();

function planoDaPessoa({ supabase, usuarioId }: ContextoDaAcao) {
  return criarRepositorioNoBanco(supabase, usuarioId);
}

// ---------------------------------------------------------------------------
// Leituras
// ---------------------------------------------------------------------------

export const lerPlanoAtivo = acaoProtegida(semEntrada, "leitura", (_entrada, contexto) =>
  planoDaPessoa(contexto).planoAtivo(),
);

/** Para a tela Férias: a viagem e os turnos ocupados, sem as atividades. */
export const lerViagemAtivaComBloqueados = acaoProtegida(semEntrada, "leitura", (_entrada, contexto) =>
  planoDaPessoa(contexto).viagemAtivaComBloqueados(),
);

export const lerViagemAtiva = acaoProtegida(semEntrada, "leitura", (_entrada, contexto) =>
  planoDaPessoa(contexto).viagemAtiva(),
);

export const lerViagens = acaoProtegida(semEntrada, "leitura", (_entrada, contexto) =>
  planoDaPessoa(contexto).listarViagens(),
);

export const lerAtividades = acaoProtegida(id, "leitura", async (viagemId, contexto) => {
  await exigirViagensDoUsuario(contexto, [viagemId]);
  return planoDaPessoa(contexto).listarAtividades(viagemId);
});

export const lerBloqueados = acaoProtegida(id, "leitura", async (viagemId, contexto) => {
  await exigirViagensDoUsuario(contexto, [viagemId]);
  return planoDaPessoa(contexto).listarBloqueados(viagemId);
});

// ---------------------------------------------------------------------------
// Gravações
// ---------------------------------------------------------------------------

/**
 * A viagem pode ser nova, então a posse não é conferida antes: no banco, uma id que já é de outra
 * pessoa bate na chave primária e a gravação inteira falha.
 */
export const salvarViagem = acaoProtegida(viagemComTurnosOcupados, "gravacao", ({ viagem, bloqueios }, contexto) =>
  planoDaPessoa(contexto).salvarViagem(viagem, bloqueios),
);

export const ativarViagem = acaoProtegida(id, "gravacao", async (viagemId, contexto) => {
  await exigirViagensDoUsuario(contexto, [viagemId]);
  await planoDaPessoa(contexto).ativarViagem(viagemId);
});

export const salvarAtividades = acaoProtegida(listaDeAtividades, "gravacao", async (atividades, contexto) => {
  await exigirViagensDoUsuario(
    contexto,
    atividades.map((atividade) => atividade.viagem_id),
  );
  return planoDaPessoa(contexto).salvarAtividades(atividades);
});

/** Atividade de outra pessoa conta como inexistente, e a lista inteira falha (função do banco). */
export const apagarAtividades = acaoProtegida(listaDeIds, "gravacao", (ids, contexto) =>
  planoDaPessoa(contexto).apagarAtividades(ids),
);

export const desfazerApagar = acaoProtegida(listaDeIds, "gravacao", (ids, contexto) =>
  planoDaPessoa(contexto).desfazerApagar(ids),
);

/** Atividade de outra pessoa ou que não existe é ignorada: a RLS esconde a linha (função do banco). */
export const marcarFicouParaTras = acaoProtegida(listaDeIds, "gravacao", (ids, contexto) =>
  planoDaPessoa(contexto).marcarComoFicouParaTras(ids),
);

export const bloquearTurno = acaoProtegida(turnoBloqueadoEntrada, "gravacao", async (bloqueio, contexto) => {
  await exigirViagensDoUsuario(contexto, [bloqueio.viagem_id]);
  return planoDaPessoa(contexto).bloquearTurno(bloqueio);
});

/** Turno de outra pessoa: a RLS esconde a linha e nada é apagado. */
export const desbloquearTurno = acaoProtegida(id, "gravacao", (bloqueioId, contexto) =>
  planoDaPessoa(contexto).desbloquearTurno(bloqueioId),
);
