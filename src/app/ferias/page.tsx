import { Navbar } from "@/componentes/Navbar";
import { ConfigurarFerias } from "./ConfigurarFerias";

export const metadata = { title: "Suas férias" };

/**
 * Prancha 10, versão simples: destino digitado (sem o catálogo), datas, quem vai, ritmo,
 * gostos e turnos ocupados.
 */
export default function PaginaFerias() {
  return (
    <>
      <Navbar ativo="/" />
      <main className="largura-da-pagina flex-1 pb-10 pt-6">
        <ConfigurarFerias />
      </main>
    </>
  );
}
