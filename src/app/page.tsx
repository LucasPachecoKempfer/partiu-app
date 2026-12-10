import { Navbar } from "@/componentes/Navbar";
import { PainelInicio } from "./PainelInicio";

export default function Inicio() {
  return (
    <>
      <Navbar ativo="/" />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-12 py-10">
        <PainelInicio />
      </main>
    </>
  );
}
