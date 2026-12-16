import { getImageProps, type StaticImageData } from "next/image";
import { TIPOS_DE_DESTINO, type TipoDeDestino } from "@/catalogo/esquema";
// As fotos do protótipo, uma por tipo de destino (docs/prototipo/fotos), em 800 x 500.
import fotoDaCachoeira from "@/imagens/cachoeira-provisoria.jpg";
import fotoDaCasa from "@/imagens/casa-provisoria.jpg";
import fotoDaCidade from "@/imagens/cidade-provisoria.jpg";
import fotoDoInterior from "@/imagens/interior-provisoria.jpg";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import fotoDaSerra from "@/imagens/serra-provisoria.jpg";

/**
 * As fotos dos destinos: uma por tipo, e não por lugar, porque cada foto de lugar pediria a licença
 * da imagem (docs/plano-etapa-3.md).
 */

/** Os atributos do <img>, já sem o estilo inline. */
export type FotoPronta = Omit<ReturnType<typeof getImageProps>["props"], "style">;

/**
 * Para o <Image> das telas que só aparecem no navegador, depois de o plano carregar (Configurar
 * férias, Cronograma). O que o servidor desenha usa fotosDosTipos, sem o estilo inline.
 */
export const FOTO_DO_TIPO: Record<TipoDeDestino, StaticImageData> = {
  praia: fotoDaPraia,
  serra: fotoDaSerra,
  cidade_historica: fotoDaCidade,
  cachoeiras: fotoDaCachoeira,
  interior: fotoDoInterior,
};

/**
 * Os atributos do <img> já com as versões menores da foto. Vai sem o `style` que o Next escreve,
 * porque a CSP de produção barra estilo inline; o tamanho fica nas classes de quem mostra a foto.
 * `larguraNaTela` é o `sizes` do <img>: a largura que a foto ocupa, para o navegador baixar a versão certa.
 */
function fotoPronta(foto: StaticImageData, larguraNaTela: string): FotoPronta {
  const { props } = getImageProps({ src: foto, alt: "", sizes: larguraNaTela });
  const { style: estiloInline, ...semEstilo } = props;
  return semEstilo;
}

/** A foto de cada tipo de destino, pronta para o <img>. */
export function fotosDosTipos(larguraNaTela: string): Record<TipoDeDestino, FotoPronta> {
  return Object.fromEntries(
    TIPOS_DE_DESTINO.map((tipo) => [tipo, fotoPronta(FOTO_DO_TIPO[tipo], larguraNaTela)]),
  ) as Record<TipoDeDestino, FotoPronta>;
}

/** A foto do cartão Em casa, que não é um tipo de destino. */
export function fotoDeCasa(larguraNaTela: string): FotoPronta {
  return fotoPronta(fotoDaCasa, larguraNaTela);
}
