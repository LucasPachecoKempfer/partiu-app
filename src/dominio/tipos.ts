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

/** Como o turno entra numa frase: "25 de dez, de manhã". */
export const TURNO_NA_FRASE: Record<Turno, string> = {
  manha: "de manhã",
  tarde: "à tarde",
  noite: "à noite",
};

export const ROTULO_QUEM_VAI: Record<QuemVai, string> = {
  so_eu: "Só eu",
  casal: "Casal",
  familia: "Família",
  amigos: "Amigos",
};

export const ROTULO_RITMO: Record<Ritmo, { nome: string; descricao: string }> = {
  1: { nome: "Tranquilo", descricao: "1 turno por dia" },
  2: { nome: "Equilibrado", descricao: "2 turnos por dia" },
  3: { nome: "Intenso", descricao: "3 turnos por dia" },
};

/**
 * "Do que vocês gostam?" da prancha 10. Ficam como texto na viagem (campo gostos).
 * Cuidado ao renomear: as viagens já salvas guardam o texto antigo, que some das opções.
 */
export const GOSTOS = ["Praia", "Trilha", "Museus", "Comer bem", "Vida noturna", "Compras", "Parques"] as const;

/**
 * O formulário ainda não pergunta o fuso: toda viagem nasce no horário de Brasília.
 * [Suposição] Serve enquanto as viagens forem no Brasil. O fuso decide o "Agora" e quando o dia acaba.
 */
export const FUSO_PADRAO = "America/Sao_Paulo";

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  ar_livre: "Ao ar livre",
  cultura: "Cultura",
  comida_festa: "Comida e festa",
  descanso: "Descanso",
};
