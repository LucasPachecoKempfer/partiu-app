import Link from "next/link";
import { Navbar } from "@/componentes/Navbar";

export default function Inicio() {
  return (
    <>
      <Navbar ativo="/" />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-10 py-12">
        <h1 className="text-titulo-pagina">Partiu</h1>
        <p className="mt-3 max-w-xl text-texto-suave">
          Etapa 0, Fundação. As telas do cronograma chegam na etapa 1. Por enquanto, confira os tokens e
          componentes base no guia visual.
        </p>
        <Link href="/guia-visual" className="mt-6 inline-block font-semibold text-mar underline-offset-4 hover:underline">
          Abrir o guia visual
        </Link>
      </main>
    </>
  );
}
