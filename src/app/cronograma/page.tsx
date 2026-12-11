import { Navbar } from "@/componentes/Navbar";
import { PainelCronograma } from "./PainelCronograma";

export const metadata = { title: "Cronograma" };

/** Prancha 05: uma semana por vez, o dia escolhido com Manhã, Tarde e Noite. */
export default function Cronograma() {
  return (
    <>
      <Navbar ativo="/cronograma" />
      <main className="largura-da-pagina flex-1 pb-10 pt-6 sm:pt-[30px]">
        <PainelCronograma />
      </main>
    </>
  );
}
