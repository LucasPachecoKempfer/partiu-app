import { TURNOS, type Turno } from "./tipos";

/** Faixas do guia visual: Manhã 8h às 12h, Tarde 13h às 18h, Noite 19h em diante. */
export const FAIXA_TURNO: Record<Turno, { inicio: string; fim: string | null; texto: string }> = {
  manha: { inicio: "08:00", fim: "12:00", texto: "8h às 12h" },
  tarde: { inicio: "13:00", fim: "18:00", texto: "13h às 18h" },
  noite: { inicio: "19:00", fim: null, texto: "19h em diante" },
};

const HORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;

function emMinutos(horario: string): number {
  const partes = HORARIO.exec(horario);
  if (!partes) throw new Error(`Horário inválido: ${horario}`);
  const [, horas, minutos] = partes;
  return Number(horas) * 60 + Number(minutos);
}

/** Para ordenar por dia e, no mesmo dia, Manhã, Tarde e Noite. */
export function porDataETurno(
  primeiro: { data: string; turno: Turno },
  segundo: { data: string; turno: Turno },
): number {
  return (
    primeiro.data.localeCompare(segundo.data) ||
    TURNOS.indexOf(primeiro.turno) - TURNOS.indexOf(segundo.turno)
  );
}

/**
 * Turno de um horário digitado (regra "Horário" do modelo v1):
 * até 11h59 é Manhã, de 12h00 a 18h59 é Tarde, 19h00 em diante é Noite.
 * As faixas 12h–13h e 18h–19h vão para a Tarde [Suposição do modelo v1].
 */
export function turnoDoHorario(horario: string): Turno {
  const minutos = emMinutos(horario);
  if (minutos < 12 * 60) return "manha";
  if (minutos < 19 * 60) return "tarde";
  return "noite";
}

/** "08:00" vira "8h" e "15:30" vira "15h30", como nos cartões do protótipo. */
export function horarioCurto(horario: string): string {
  const minutos = emMinutos(horario);
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto === 0 ? `${horas}h` : `${horas}h${String(resto).padStart(2, "0")}`;
}

/** Horas e minutos de um instante no fuso da viagem (ex.: America/Sao_Paulo). */
export function horarioNoFuso(instante: Date, fuso: string): string {
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const hora = partes.find((pedaco) => pedaco.type === "hour")?.value ?? "00";
  const minuto = partes.find((pedaco) => pedaco.type === "minute")?.value ?? "00";
  return `${hora}:${minuto}`;
}

/**
 * Turno de agora, que o Início e o Cronograma selecionam sozinhos.
 * Usa a mesma divisão do horário digitado, então de madrugada (antes das 8h) é Manhã.
 */
export function turnoDeAgora(instante: Date, fuso: string): Turno {
  return turnoDoHorario(horarioNoFuso(instante, fuso));
}
