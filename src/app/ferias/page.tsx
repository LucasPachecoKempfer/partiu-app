import { resumosDosDestinos } from "@/catalogo";
import { Navbar } from "@/componentes/Navbar";
import { ConfigurarFerias } from "./ConfigurarFerias";
import { destinoEscolhido } from "./destino-escolhido";

export const metadata = { title: "Suas férias" };

/**
 * Prancha 10, lado esquerdo: destino, datas, quem vai, ritmo, gostos e turnos ocupados.
 * Vindo da tela Destinos, o endereço traz o destino escolhido (`?destino=` ou `?nome=`), que é
 * lido aqui no servidor. O navegador recebe só o resumo dos destinos, para mostrar a foto e a
 * frase do destino da viagem salva: o catálogo inteiro, com os programas, fica aqui.
 */
export default async function PaginaFerias({ searchParams }: PageProps<"/ferias">) {
  const escolhido = destinoEscolhido(await searchParams);
  return (
    <>
      {/* Vindo da tela Destinos, a aba dela continua marcada, como na prancha 10. */}
      <Navbar ativo={escolhido ? "/destinos" : "/"} />
      <main className="largura-da-pagina flex-1 pb-10 pt-6">
        <ConfigurarFerias escolhido={escolhido} destinos={resumosDosDestinos()} />
      </main>
    </>
  );
}
