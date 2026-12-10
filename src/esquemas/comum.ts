import { z } from "zod";

/** Ids são UUID gerados no aparelho, para o plano sem conta subir sem trocar ids. */
export const id = z.uuid();

export const data = z.iso.date(); // AAAA-MM-DD
export const horario = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

/** Texto curto digitado pela pessoa: sem espaços nas pontas e com tamanho máximo. */
export const textoCurto = (max: number) => z.string().trim().min(1).max(max);
export const textoOpcional = (max: number) => z.string().trim().max(max).nullish();
