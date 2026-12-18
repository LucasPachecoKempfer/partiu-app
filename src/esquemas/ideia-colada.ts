import { z } from "zod";

/**
 * Um texto da resposta que a pessoa cola da IA dela ("Pedir ideias à sua IA"). Vem de fora do
 * Partiu, então além do tamanho recusa marcação (< e >) e caracteres de controle: nenhum nome
 * de programa precisa deles, e assim nada parecido com código entra no plano. O React já
 * desenha tudo como texto; isto é uma camada a mais.
 */
export const textoColado = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((texto) => !/[<>\u0000-\u001F\u007F]/.test(texto), "Texto com caracteres estranhos");
