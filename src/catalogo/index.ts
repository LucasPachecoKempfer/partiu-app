import type { Destino, Programa } from "./esquema";
import { FLORIANOPOLIS } from "./destinos/florianopolis";
import { FORTALEZA } from "./destinos/fortaleza";
import { FOZ_DO_IGUACU } from "./destinos/foz-do-iguacu";
import { GRAMADO } from "./destinos/gramado";
import { JOAO_PESSOA } from "./destinos/joao-pessoa";
import { MACEIO } from "./destinos/maceio";
import { NATAL } from "./destinos/natal";
import { PORTO_DE_GALINHAS } from "./destinos/porto-de-galinhas";
import { PORTO_SEGURO } from "./destinos/porto-seguro";
import { RECIFE } from "./destinos/recife";
import { RIO_DE_JANEIRO } from "./destinos/rio-de-janeiro";
import { SALVADOR } from "./destinos/salvador";

export { IDEIAS_GENERICAS } from "./ideias-genericas";

/**
 * Os destinos do catálogo, na ordem em que aparecem na tela Destinos. Destino novo entra aqui e
 * em `carregar-destino.ts`, que o navegador usa para baixar só os programas da viagem.
 */
export const DESTINOS: readonly Destino[] = [
  RIO_DE_JANEIRO,
  FLORIANOPOLIS,
  GRAMADO,
  SALVADOR,
  MACEIO,
  PORTO_DE_GALINHAS,
  FOZ_DO_IGUACU,
  FORTALEZA,
  JOAO_PESSOA,
  PORTO_SEGURO,
  RECIFE,
  NATAL,
];

/** O destino do endereço (`/ferias?destino=salvador`), ou undefined quando o slug não está no catálogo. */
export function destinoPeloSlug(slug: string): Destino | undefined {
  return DESTINOS.find((destino) => destino.slug === slug);
}

/**
 * Os programas do destino da viagem, para o rascunho das férias. Destino livre, ou um id que
 * saiu do catálogo, não tem programas: o rascunho usa só as ideias genéricas.
 */
export function programasDoDestino(destinoId: string | null): Programa[] {
  return DESTINOS.find((destino) => destino.id === destinoId)?.programas ?? [];
}

/**
 * O que as telas do navegador precisam saber de um destino, sem os programas: o catálogo inteiro
 * pesa mais de 100 KB e cresce a cada destino, então ele fica no servidor e só os resumos vão para a tela.
 */
export type ResumoDoDestino = Pick<Destino, "id" | "slug" | "nome" | "frase" | "tipo">;

export function resumosDosDestinos(): ResumoDoDestino[] {
  return DESTINOS.map(({ id, slug, nome, frase, tipo }) => ({ id, slug, nome, frase, tipo }));
}
