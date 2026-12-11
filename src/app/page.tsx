import { Navbar } from "@/componentes/Navbar";
import { PainelInicio } from "./PainelInicio";

export default function Inicio() {
  return (
    <>
      <Navbar ativo="/" />
      <main className="largura-da-pagina flex-1 py-8 sm:py-10">
        <PainelInicio />
      </main>
    </>
  );
}
