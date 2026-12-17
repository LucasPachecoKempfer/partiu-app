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

/**
 * De onde veio a atividade: a pessoa escreveu (manual), aceitou uma sugestão do assistente ou
 * salvou o rascunho das férias. Fica gravado para a tela de detalhe mostrar de onde veio.
 */
export const ORIGENS_DA_ATIVIDADE = ["manual", "sugestao", "rascunho"] as const;
export type OrigemDaAtividade = (typeof ORIGENS_DA_ATIVIDADE)[number];

/**
 * Faixa de preço por pessoa de um programa do catálogo. Faixa, e não valor, porque preço muda e o
 * catálogo não acompanha. Fica aqui porque o assistente também filtra por ela ("de graça").
 */
export const FAIXAS_DE_PRECO = ["de_graca", "ate_30", "ate_100", "mais_de_100"] as const;
export type FaixaDePreco = (typeof FAIXAS_DE_PRECO)[number];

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
 * "Do que vocês gostam?" da prancha 10. A viagem guarda a chave (campo gostos) e a tela mostra o
 * rótulo, então trocar um rótulo não mexe nas viagens já salvas. Chave nova pode entrar (e no
 * check do banco, em supabase/migrations); trocar ou tirar uma chave exige migrar os dados.
 */
export const GOSTOS = ["praia", "trilha", "museus", "comer_bem", "vida_noturna", "compras", "parques"] as const;
export type Gosto = (typeof GOSTOS)[number];

export const ROTULO_GOSTO: Record<Gosto, string> = {
  praia: "Praia",
  trilha: "Trilha",
  museus: "Museus",
  comer_bem: "Comer bem",
  vida_noturna: "Vida noturna",
  compras: "Compras",
  parques: "Parques",
};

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
