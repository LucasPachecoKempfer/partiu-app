import { destinoPeloSlug } from "@/catalogo";
import { textoCurto } from "@/esquemas/comum";

/**
 * O destino que vem da tela Destinos e preenche o formulário. Só vale depois de "Salvar férias".
 * destino_id é null no nome livre, para a viagem deixar de apontar para o destino do catálogo de antes.
 */
export type DestinoEscolhido = { destino_id: string | null; nome_destino: string; fuso?: string };

/** O mesmo limite do nome_destino da viagem (esquemas/viagem.ts). */
const nomeLivre = textoCurto(120);

/**
 * Lê o destino do endereço: `?destino=salvador` (um destino do catálogo, que traz o nome e o fuso)
 * ou `?nome=Ubatuba` (o nome digitado na busca, fora do catálogo). Qualquer outra coisa é ignorada:
 * o endereço pode ter sido digitado ou alterado à mão.
 */
export function destinoEscolhido(parametros: Record<string, string | string[] | undefined>): DestinoEscolhido | null {
  const { destino: slug, nome } = parametros;

  const doCatalogo = typeof slug === "string" ? destinoPeloSlug(slug) : undefined;
  if (doCatalogo) return { destino_id: doCatalogo.id, nome_destino: doCatalogo.nome, fuso: doCatalogo.fuso };

  const nomeValido = nomeLivre.safeParse(nome);
  return nomeValido.success ? { destino_id: null, nome_destino: nomeValido.data } : null;
}
