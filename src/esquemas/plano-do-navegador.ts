import { z } from "zod";
import { atividadeEntrada } from "./atividade";
import { turnoBloqueadoEntrada } from "./turno-bloqueado";
import { viagemEntrada } from "./viagem";

/**
 * O plano sem conta, como sobe do navegador para a conta no primeiro login (src/servidor/acoes/migracao.ts).
 * Cada parte passa pelo mesmo esquema de qualquer gravação, e `.strict()` recusa campo a mais
 * (dono_id, ativa, criado_em): o dono vem da sessão, e o banco marca as datas.
 */

/** 366 dias com os três turnos cheios de atividades rapidinhas (três por turno), mais o Se der tempo. */
const MAXIMO_DE_ATIVIDADES = 3 * 3 * 366 + 300;
const MAXIMO_DE_TURNOS_OCUPADOS = 3 * 366;
/** Sem conta, as telas guardam uma viagem só; a folga é para o que o navegador já tiver guardado. */
const MAXIMO_DE_VIAGENS = 20;

export const viagemDoNavegador = z
  .object({
    viagem: viagemEntrada,
    atividades: z.array(atividadeEntrada).max(MAXIMO_DE_ATIVIDADES),
    bloqueios: z.array(turnoBloqueadoEntrada).max(MAXIMO_DE_TURNOS_OCUPADOS),
  })
  .strict()
  .superRefine(({ viagem, atividades, bloqueios }, contexto) => {
    // Cada atividade e cada turno ocupado sobem junto da viagem deles.
    if ([...atividades, ...bloqueios].some((item) => item.viagem_id !== viagem.id)) {
      contexto.addIssue({ code: "custom", message: "Item de outra viagem." });
    }
  });

export const planoDoNavegador = z.array(viagemDoNavegador).min(1).max(MAXIMO_DE_VIAGENS);

export type ViagemDoNavegador = z.infer<typeof viagemDoNavegador>;
export type PlanoDoNavegador = z.infer<typeof planoDoNavegador>;
