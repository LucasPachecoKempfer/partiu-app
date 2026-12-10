import { z } from "zod";
import { TURNOS } from "@/dominio/tipos";
import { data, id, textoOpcional } from "./comum";

/** "Algum turno já ocupado?" (prancha 10): um turno que o encaixe trata como cheio. */
export const turnoBloqueadoEntrada = z
  .object({
    id,
    viagem_id: id,
    data,
    turno: z.enum(TURNOS),
    motivo: textoOpcional(200),
  })
  .strict();

export type TurnoBloqueadoEntrada = z.infer<typeof turnoBloqueadoEntrada>;
