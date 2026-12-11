/**
 * Datas do calendário da viagem, sempre no formato "AAAA-MM-DD" (como o Postgres e o Zod guardam).
 * As contas são feitas em UTC para o fuso do computador não mudar o dia.
 */

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const UM_DIA = 24 * 60 * 60 * 1000;

function emMilissegundos(data: string): number {
  const partes = DATA.exec(data);
  if (!partes) throw new Error(`Data inválida: ${data}`);
  const [, ano, mes, dia] = partes;
  // Date.UTC trata os anos 0 a 99 como 1900 a 1999; setUTCFullYear usa o ano exato.
  // (Defesa extra: as telas já recusam anos fora de dominio/periodo antes de chegar aqui.)
  const instante = new Date(0);
  instante.setUTCFullYear(Number(ano), Number(mes) - 1, Number(dia));
  return instante.getTime();
}

function deMilissegundos(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** A data existe no calendário? "2026-02-30" tem o formato certo, mas não existe. */
export function dataExiste(data: string): boolean {
  return DATA.test(data) && deMilissegundos(emMilissegundos(data)) === data;
}

/** Soma (ou subtrai, com quantidade negativa) dias a uma data. */
export function somarDias(data: string, quantidade: number): string {
  return deMilissegundos(emMilissegundos(data) + quantidade * UM_DIA);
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

/** Quantos dias tem a viagem, contando a ida e a volta. */
export function quantidadeDeDias(inicio: string, fim: string): number {
  return Math.round((emMilissegundos(fim) - emMilissegundos(inicio)) / UM_DIA) + 1;
}

/** "sáb, 19 de dez", como nos campos de data do protótipo. */
export function dataComDiaDaSemana(data: string): string {
  return formatar(data, { weekday: "short", day: "numeric", month: "short" });
}

/** "sáb, 19 de dez a dom, 3 de jan, 16 dias" */
export function periodoDaViagem(inicio: string, fim: string): string {
  const dias = quantidadeDeDias(inicio, fim);
  const total = dias === 1 ? "1 dia" : `${dias} dias`;
  return `${dataComDiaDaSemana(inicio)} a ${dataComDiaDaSemana(fim)}, ${total}`;
}

/** "25 de dez", para frases curtas como "25 de dez, de manhã". */
export function dataCurta(data: string): string {
  return formatar(data, { day: "numeric", month: "short" });
}

/** 0 é domingo, 1 é segunda, até 6, sábado (como o Date do JavaScript). */
export function diaDaSemana(data: string): number {
  return new Date(emMilissegundos(data)).getUTCDay();
}

/** "seg", "ter", "qua", como na tira de dias do cronograma. */
export function nomeCurtoDoDia(data: string): string {
  return formatar(data, { weekday: "short" });
}

const DIA_DA_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** "Sexta", "Sábado": o dia da semana sem o "-feira", para começar uma linha. */
export function diaDaSemanaCurto(data: string): string {
  return DIA_DA_SEMANA[diaDaSemana(data)];
}

const NO_DIA_DA_SEMANA = ["no domingo", "na segunda", "na terça", "na quarta", "na quinta", "na sexta", "no sábado"];

/** "na quinta", "no sábado": o dia da semana como entra numa frase. */
export function noDiaDaSemana(data: string): string {
  return NO_DIA_DA_SEMANA[diaDaSemana(data)];
}

/** "segunda-feira", "sábado". */
export function nomeDoDia(data: string): string {
  return formatar(data, { weekday: "long" });
}

/** "21", o número do dia no mês. */
export function numeroDoDia(data: string): string {
  return String(Number(data.slice(8, 10)));
}

/** "24 de dezembro". */
export function dataPorExtenso(data: string): string {
  return formatar(data, { day: "numeric", month: "long" });
}

/** "dezembro", o nome do mês desta data. */
export function nomeDoMes(data: string): string {
  return formatar(data, { month: "long" });
}

/** "dezembro de 2026", o título de um mês no calendário. */
export function mesPorExtenso(data: string): string {
  return formatar(data, { month: "long", year: "numeric" });
}

/**
 * "21 a 27 de dezembro" no mesmo mês, "29 de dezembro a 4 de janeiro" entre meses.
 * Sem o ano, como no protótipo: as férias nunca passam de um ano (dominio/periodo).
 */
export function intervaloDeDatas(inicio: string, fim: string): string {
  const mesmoMes = inicio.slice(0, 7) === fim.slice(0, 7);
  if (mesmoMes) return `${numeroDoDia(inicio)} a ${dataPorExtenso(fim)}`;
  return `${dataPorExtenso(inicio)} a ${dataPorExtenso(fim)}`;
}

function formatar(data: string, opcoes: Intl.DateTimeFormatOptions): string {
  const texto = new Intl.DateTimeFormat("pt-BR", { ...opcoes, timeZone: "UTC" }).format(
    emMilissegundos(data),
  );
  return texto.replaceAll(".", ""); // o Intl escreve "sáb., 19 de dez."; o protótipo não usa ponto
}

/** O dia do calendário de um instante no fuso da viagem (ex.: America/Sao_Paulo). */
export function dataNoFuso(instante: Date, fuso: string): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instante);
  const parte = (tipo: string) => partes.find((pedaco) => pedaco.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}
