import { Navbar } from "@/componentes/Navbar";
import { PainelInicio } from "./PainelInicio";

export default function Inicio() {
  return (
    <>
      <Navbar ativo="/" />
      {/* Flex em coluna: no desktop, o Início estica até o fim da janela, com o Assistente crescendo. */}
      <main className="largura-da-pagina flex flex-1 flex-col pb-10 pt-6 sm:pt-[30px]">
        <PainelInicio />
      </main>
    </>
  );
}
