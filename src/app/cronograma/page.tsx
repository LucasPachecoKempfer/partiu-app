import { Navbar } from "@/componentes/Navbar";
import { PainelCronograma } from "./PainelCronograma";

export const metadata = { title: "Cronograma" };

/** Prancha 05: uma semana por vez, o dia escolhido com Manhã, Tarde e Noite. */
export default function Cronograma() {
  return (
    <>
      <Navbar ativo="/cronograma" />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-12 pb-10 pt-[30px]">
        <PainelCronograma />
      </main>
    </>
  );
}
