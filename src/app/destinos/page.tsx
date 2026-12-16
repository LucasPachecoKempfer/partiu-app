import { getImageProps, type StaticImageData } from "next/image";
import { DESTINOS } from "@/catalogo";
import { ROTULO_TIPO_DE_DESTINO, TIPOS_DE_DESTINO, type TipoDeDestino } from "@/catalogo/esquema";
import { Navbar } from "@/componentes/Navbar";
// As fotos do protótipo, uma por tipo de destino (docs/prototipo/fotos), em 800 x 500.
import fotoDaCachoeira from "@/imagens/cachoeira-provisoria.jpg";
import fotoDaCasa from "@/imagens/casa-provisoria.jpg";
import fotoDaCidade from "@/imagens/cidade-provisoria.jpg";
import fotoDoInterior from "@/imagens/interior-provisoria.jpg";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import fotoDaSerra from "@/imagens/serra-provisoria.jpg";
import { EscolherDestino, type FotoPronta, type TipoNaTela } from "./EscolherDestino";

export const metadata = { title: "Destinos" };

const FOTO_DO_TIPO: Record<TipoDeDestino, StaticImageData> = {
  praia: fotoDaPraia,
  serra: fotoDaSerra,
  cidade_historica: fotoDaCidade,
  cachoeiras: fotoDaCachoeira,
  interior: fotoDoInterior,
};

/**
 * Prancha 09: os tipos de destino com foto, os lugares do catálogo de cada um e a busca por nome.
 * O catálogo é lido aqui no servidor, e o navegador recebe só o nome e o endereço de cada lugar.
 */
export default function Destinos() {
  const tipos: TipoNaTela[] = TIPOS_DE_DESTINO.map((tipo) => ({
    tipo,
    rotulo: ROTULO_TIPO_DE_DESTINO[tipo],
    foto: fotoPronta(FOTO_DO_TIPO[tipo]),
    destinos: DESTINOS.filter((destino) => destino.tipo === tipo).map(({ slug, nome }) => ({ slug, nome, tipo })),
  }));

  return (
    <>
      <Navbar ativo="/destinos" />
      <main className="largura-da-pagina flex-1 pb-10 pt-6 sm:pt-[30px]">
        <EscolherDestino tipos={tipos} fotoDeCasa={fotoPronta(fotoDaCasa)} />
      </main>
    </>
  );
}

/**
 * Os atributos do <img> já com as versões menores da foto. Vai sem o `style` que o Next escreve,
 * porque a CSP de produção barra estilo inline; o tamanho fica nas classes do cartão.
 */
function fotoPronta(foto: StaticImageData): FotoPronta {
  const { props } = getImageProps({
    src: foto,
    alt: "",
    // Largura do cartão: um terço da página no desktop, metade no tablet, a tela toda no celular.
    sizes: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  });
  const { style: estiloInline, ...semEstilo } = props;
  return semEstilo;
}
