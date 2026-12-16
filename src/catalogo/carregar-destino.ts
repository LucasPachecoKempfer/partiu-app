import type { Programa } from "./esquema";

/**
 * Os programas de um destino, carregados no navegador só quando a viagem é para ele. Cada
 * import() vira um arquivo à parte no build, então o Início baixa uns poucos KB do destino da
 * viagem, e não o catálogo inteiro, que passa de 100 KB.
 *
 * Destino novo entra aqui e na lista DESTINOS (index.ts). O teste catalogo.test.ts confere que
 * as duas listas têm os mesmos destinos.
 */
const CARREGAR_DESTINO: Record<string, () => Promise<{ programas: Programa[] }>> = {
  "rio-de-janeiro": async () => (await import("./destinos/rio-de-janeiro")).RIO_DE_JANEIRO,
  florianopolis: async () => (await import("./destinos/florianopolis")).FLORIANOPOLIS,
  gramado: async () => (await import("./destinos/gramado")).GRAMADO,
  salvador: async () => (await import("./destinos/salvador")).SALVADOR,
  maceio: async () => (await import("./destinos/maceio")).MACEIO,
  "porto-de-galinhas": async () => (await import("./destinos/porto-de-galinhas")).PORTO_DE_GALINHAS,
  "foz-do-iguacu": async () => (await import("./destinos/foz-do-iguacu")).FOZ_DO_IGUACU,
  fortaleza: async () => (await import("./destinos/fortaleza")).FORTALEZA,
  "joao-pessoa": async () => (await import("./destinos/joao-pessoa")).JOAO_PESSOA,
  "porto-seguro": async () => (await import("./destinos/porto-seguro")).PORTO_SEGURO,
  recife: async () => (await import("./destinos/recife")).RECIFE,
  natal: async () => (await import("./destinos/natal")).NATAL,
};

/** Os slugs que dá para carregar, para o teste comparar com o catálogo. */
export const SLUGS_CARREGAVEIS = Object.keys(CARREGAR_DESTINO);

/** Os programas do destino. Um slug que não está no catálogo não tem programas. */
export async function carregarProgramas(slug: string): Promise<Programa[]> {
  // hasOwn: "constructor" e outros nomes herdados do Object não contam como destino.
  if (!Object.hasOwn(CARREGAR_DESTINO, slug)) return [];
  return (await CARREGAR_DESTINO[slug]()).programas;
}
