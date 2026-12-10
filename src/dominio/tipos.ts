/**
 * Valores fixos do modelo de dados v1. No Postgres viram enums com os mesmos nomes
 * (ver supabase/migrations). Dia e turno não são tabelas.
 */

export const TURNOS = ["manha", "tarde", "noite"] as const;
export type Turno = (typeof TURNOS)[number];

export const CATEGORIAS = ["ar_livre", "cultura", "comida_festa", "descanso"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const DURACOES = ["rapidinho", "turno_todo", "dia_todo"] as const;
export type Duracao = (typeof DURACOES)[number];

export const ESTADOS_ATIVIDADE = ["planejada", "feita", "ficou_para_tras", "descartada"] as const;
export type EstadoAtividade = (typeof ESTADOS_ATIVIDADE)[number];

export const QUEM_VAI = ["so_eu", "casal", "familia", "amigos"] as const;
export type QuemVai = (typeof QUEM_VAI)[number];

export const PRIORIDADES = ["alta", "normal"] as const;
export type Prioridade = (typeof PRIORIDADES)[number];

/** Ritmo: teto de turnos ocupados por dia (Tranquilo 1, Equilibrado 2, Intenso 3). */
export const RITMOS = [1, 2, 3] as const;
export type Ritmo = (typeof RITMOS)[number];

export const ROTULO_TURNO: Record<Turno, string> = {
  manha: "Manhã",
  tarde: "Tarde",
  noite: "Noite",
};

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  ar_livre: "Ao ar livre",
  cultura: "Cultura",
  comida_festa: "Comida e festa",
  descanso: "Descanso",
};
