import { resumosDosDestinos } from "@/catalogo";
import { Navbar } from "@/componentes/Navbar";
import { Assinatura } from "@/componentes/Assinatura";
import { PainelCronograma } from "./PainelCronograma";

export const metadata = { title: "Cronograma" };

/**
 * Prancha 05: uma semana por vez, o dia escolhido com Manhã, Tarde e Noite. Os resumos do catálogo
 * vão para a foto do destino na coluna lateral; os programas ficam no servidor.
 */
export default function Cronograma() {
  return (
    <>
      <Navbar ativo="/cronograma" />
      <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
        <PainelCronograma destinos={resumosDosDestinos()} />
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
    </>
  );
}
