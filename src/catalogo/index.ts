import type { Destino } from "./esquema";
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

/** Os destinos do catálogo, na ordem em que aparecem na tela Destinos. Destino novo entra aqui. */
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

/** O destino do endereço /destinos/[slug], ou undefined quando o slug não está no catálogo. */
export function destinoPeloSlug(slug: string): Destino | undefined {
  return DESTINOS.find((destino) => destino.slug === slug);
}
