/**
 * O que novoId usa do `crypto` do navegador. Nos testes entra um sem randomUUID, como numa
 * página sem HTTPS.
 */
export type GeradorAleatorio = Pick<Crypto, "getRandomValues"> & Partial<Pick<Crypto, "randomUUID">>;

/**
 * Um id novo: UUID v4 gerado no aparelho, para o plano sem conta subir para a conta sem trocar ids.
 *
 * O crypto.randomUUID só existe em página segura (HTTPS ou localhost). Aberto pelo IP do
 * computador na rede de casa, para testar no celular, ele não existe. Aí o UUID é montado com
 * crypto.getRandomValues, que existe em qualquer página e usa o mesmo gerador seguro.
 */
export function novoId(gerador: GeradorAleatorio = crypto): string {
  if (typeof gerador.randomUUID === "function") return gerador.randomUUID();
  return uuidV4(gerador.getRandomValues(new Uint8Array(16)));
}

/** O texto do UUID v4 (RFC 9562) a partir de 16 bytes aleatórios. */
function uuidV4(bytes: Uint8Array): string {
  // Seis bits fixos marcam "versão 4, variante RFC": o terceiro grupo começa com 4, e o quarto
  // com 8, 9, a ou b. São esses bits que o z.uuid() dos esquemas confere.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hexadecimal = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const grupos = [
    hexadecimal.slice(0, 8),
    hexadecimal.slice(8, 12),
    hexadecimal.slice(12, 16),
    hexadecimal.slice(16, 20),
    hexadecimal.slice(20),
  ];
  return grupos.join("-");
}
