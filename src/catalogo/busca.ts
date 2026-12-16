import { ROTULO_TIPO_DE_DESTINO, type TipoDeDestino } from "./esquema";

/** O mínimo de um destino que a busca precisa, para a tela não levar o catálogo inteiro ao navegador. */
export type DestinoNaBusca = { slug: string; nome: string; tipo: TipoDeDestino };

/** Minúsculas e sem acento, para "joao" achar "João Pessoa". */
export function textoDeBusca(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * Os destinos que a busca acha, pelo nome ("flori") ou pelo tipo ("serra"), como sugere o campo
 * "Digite uma cidade, praia ou serra". Busca vazia acha todos.
 */
export function destinosDaBusca<Destino extends DestinoNaBusca>(destinos: readonly Destino[], busca: string): Destino[] {
  const procurado = textoDeBusca(busca);
  if (!procurado) return [...destinos];
  return destinos.filter(
    (destino) =>
      textoDeBusca(destino.nome).includes(procurado) ||
      textoDeBusca(ROTULO_TIPO_DE_DESTINO[destino.tipo]).includes(procurado),
  );
}
