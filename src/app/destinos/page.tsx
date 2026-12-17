import { resumosDosDestinos } from "@/catalogo";
import { ROTULO_TIPO_DE_DESTINO, TIPOS_DE_DESTINO } from "@/catalogo/esquema";
import { Assinatura } from "@/componentes/Assinatura";
import { fotoDeCasa, fotosDosTipos } from "@/componentes/fotos-dos-destinos";
import { Navbar } from "@/componentes/Navbar";
import { EscolherDestino, type TipoNaTela } from "./EscolherDestino";

export const metadata = { title: "Destinos" };

/** Largura do cartão: um terço da página no desktop, metade no tablet, a tela toda no celular. */
const LARGURA_DO_CARTAO = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

/**
 * Prancha 09: os tipos de destino com foto, os lugares do catálogo de cada um e a busca por nome.
 * O catálogo é lido aqui no servidor, e o navegador recebe só o resumo de cada lugar, sem os programas.
 */
export default function Destinos() {
  const fotos = fotosDosTipos(LARGURA_DO_CARTAO);
  const destinos = resumosDosDestinos();
  const tipos: TipoNaTela[] = TIPOS_DE_DESTINO.map((tipo) => ({
    tipo,
    rotulo: ROTULO_TIPO_DE_DESTINO[tipo],
    foto: fotos[tipo],
    destinos: destinos.filter((destino) => destino.tipo === tipo),
  }));

  return (
    <>
      <Navbar ativo="/destinos" />
      <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
        <EscolherDestino tipos={tipos} fotoDeCasa={fotoDeCasa(LARGURA_DO_CARTAO)} />
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
    </>
  );
}
