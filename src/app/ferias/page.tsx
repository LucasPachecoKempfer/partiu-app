import { Navbar } from "@/componentes/Navbar";
import { ConfigurarFerias } from "./ConfigurarFerias";
import { destinoEscolhido } from "./destino-escolhido";

export const metadata = { title: "Suas férias" };

/**
 * Prancha 10, versão simples: destino, datas, quem vai, ritmo, gostos e turnos ocupados.
 * Vindo da tela Destinos, o endereço traz o destino escolhido (`?destino=` ou `?nome=`), que é
 * lido aqui no servidor: assim o catálogo inteiro não vai para o navegador.
 */
export default async function PaginaFerias({ searchParams }: PageProps<"/ferias">) {
  const escolhido = destinoEscolhido(await searchParams);
  return (
    <>
      <Navbar ativo="/" />
      <main className="largura-da-pagina flex-1 pb-10 pt-6">
        <ConfigurarFerias escolhido={escolhido} />
      </main>
    </>
  );
}
