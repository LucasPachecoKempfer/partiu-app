/**
 * Datas do calendário da viagem, sempre no formato "AAAA-MM-DD" (como o Postgres e o Zod guardam).
 * As contas são feitas em UTC para o fuso do computador não mudar o dia.
 */

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const UM_DIA = 24 * 60 * 60 * 1000;

function emMilissegundos(data: string): number {
  const m = DATA.exec(data);
  if (!m) throw new Error(`Data inválida: ${data}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function deMilissegundos(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Soma (ou subtrai, com n negativo) dias a uma data. */
export function somarDias(data: string, n: number): string {
  return deMilissegundos(emMilissegundos(data) + n * UM_DIA);
}

/** Todos os dias de início a fim, incluindo os dois. 19/12 a 03/01 dá 16 dias. */
export function diasEntre(inicio: string, fim: string): string[] {
  const dias: string[] = [];
  const fimMs = emMilissegundos(fim);
  for (let ms = emMilissegundos(inicio); ms <= fimMs; ms += UM_DIA) {
    dias.push(deMilissegundos(ms));
  }
  return dias;
}

/** O dia do calendário de um instante no fuso da viagem (ex.: America/Sao_Paulo). */
export function dataNoFuso(instante: Date, fuso: string): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instante);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}
