import { Navbar } from "@/componentes/Navbar";
import { PainelInicio } from "./PainelInicio";

export default function Inicio() {
  return (
    <>
      <Navbar ativo="/" />
      <main className="largura-da-pagina flex-1 pb-10 pt-6 sm:pt-[30px]">
        <PainelInicio />
      </main>
    </>
  );
}
