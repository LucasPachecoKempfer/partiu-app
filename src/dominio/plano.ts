import { horarioNoFuso, FAIXA_TURNO } from "./turnos";
import { dataNoFuso } from "./datas";
import { TURNOS, type Categoria, type Duracao, type EstadoAtividade, type Ritmo, type Turno } from "./tipos";

/**
 * O que as regras precisam saber de uma atividade. Cabe tanto a atividade salva
 * (repositório local ou remoto) quanto uma em edição no formulário.
 */
export type AtividadeNoPlano = {
  id: string;
  data?: string | null;
  turno?: Turno | null;
  turno_preferido?: Turno | null;
  duracao: Duracao;
  horario?: string | null;
  categoria?: Categoria | null;
  estado: EstadoAtividade;
  data_fixa?: boolean;
  serie_id?: string | null;
  apagado_em?: string | null;
};

export type TurnoBloqueado = { data: string; turno: Turno };

export type ViagemNoPlano = {
  data_inicio: string;
  data_fim: string;
  ritmo: Ritmo;
  fuso: string;
};

/** Um turno aguenta 3 rapidinhos [Suposição do modelo v1: rapidinho = 1/3 do turno]. */
export const VAGAS_POR_TURNO = 3;

export const VAGAS_DA_DURACAO: Record<Exclude<Duracao, "dia_todo">, number> = {
  rapidinho: 1,
  turno_todo: VAGAS_POR_TURNO,
};

/** Descartadas e apagadas não ocupam lugar no cronograma. */
export function contaNoPlano(atividade: AtividadeNoPlano): boolean {
  return !atividade.apagado_em && atividade.estado !== "descartada";
}

/** Retrato de um dia: quanto de cada turno está usado. */
export type OcupacaoDia = {
  vagasUsadas: Record<Turno, number>;
  temAtividade: Record<Turno, boolean>;
  bloqueado: Record<Turno, boolean>;
  diaTodo: boolean;
  atividades: number;
};

function diaVazio(): OcupacaoDia {
  return {
    vagasUsadas: { manha: 0, tarde: 0, noite: 0 },
    temAtividade: { manha: false, tarde: false, noite: false },
    bloqueado: { manha: false, tarde: false, noite: false },
    diaTodo: false,
    atividades: 0,
  };
}

/** Ocupação de cada dia que tem atividade ou bloqueio. Dia ausente do mapa está vazio. */
export function montarOcupacao(
  atividades: readonly AtividadeNoPlano[],
  bloqueados: readonly TurnoBloqueado[],
): Map<string, OcupacaoDia> {
  const ocupacao = new Map<string, OcupacaoDia>();
  function ocupacaoDo(data: string): OcupacaoDia {
    let dia = ocupacao.get(data);
    if (!dia) {
      dia = diaVazio();
      ocupacao.set(data, dia);
    }
    return dia;
  }

  for (const atividade of atividades) {
    if (atividade.data && contaNoPlano(atividade)) {
      registrarAtividade(ocupacaoDo(atividade.data), atividade);
    }
  }
  for (const bloqueio of bloqueados) {
    ocupacaoDo(bloqueio.data).bloqueado[bloqueio.turno] = true;
  }
  return ocupacao;
}

function registrarAtividade(dia: OcupacaoDia, atividade: AtividadeNoPlano) {
  dia.atividades += 1;

  if (atividade.duracao === "dia_todo") {
    dia.diaTodo = true;
    for (const turno of TURNOS) {
      dia.vagasUsadas[turno] = VAGAS_POR_TURNO;
      dia.temAtividade[turno] = true;
    }
    return;
  }

  if (atividade.turno) {
    dia.vagasUsadas[atividade.turno] += VAGAS_DA_DURACAO[atividade.duracao];
    dia.temAtividade[atividade.turno] = true;
  }
}

/** Dia inteiro livre: sem atividade e sem turno bloqueado. É onde cabe uma atividade de dia todo. */
export function diaEstaLivre(dia: OcupacaoDia | undefined): boolean {
  if (!dia) return true;
  return dia.atividades === 0 && !TURNOS.some((turno) => dia.bloqueado[turno]);
}

/** Vagas que sobram num turno. Turno bloqueado ou dia todo conta como cheio. */
export function vagasLivres(dia: OcupacaoDia | undefined, turno: Turno): number {
  if (!dia) return VAGAS_POR_TURNO;
  if (dia.bloqueado[turno] || dia.diaTodo) return 0;
  return Math.max(0, VAGAS_POR_TURNO - dia.vagasUsadas[turno]);
}

/** Turnos do dia com alguma atividade. É isso que o ritmo limita; bloqueio não conta. */
export function turnosOcupados(dia: OcupacaoDia | undefined): number {
  if (!dia) return 0;
  return TURNOS.filter((turno) => dia.temAtividade[turno]).length;
}

/**
 * Pôr algo neste turno mantém o dia dentro do ritmo?
 * Sim se o turno já tem atividade (não abre turno novo) ou se o dia ainda não bateu o teto.
 */
export function respeitaRitmo(dia: OcupacaoDia | undefined, turno: Turno, ritmo: Ritmo): boolean {
  if (dia?.temAtividade[turno]) return true;
  return turnosOcupados(dia) < ritmo;
}

/**
 * O turno já começou? Usa o relógio no fuso da viagem e o início de cada faixa
 * (Manhã 8h, Tarde 13h, Noite 19h). Às 7h a manhã de hoje ainda não começou.
 */
export function turnoJaComecou(data: string, turno: Turno, agora: Date, fuso: string): boolean {
  const hoje = dataNoFuso(agora, fuso);
  if (data !== hoje) return data < hoje;
  return horarioNoFuso(agora, fuso) >= FAIXA_TURNO[turno].inicio;
}
