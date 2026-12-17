import { IDEIAS_GENERICAS, programasDoDestino, resumosDosDestinos } from "@/catalogo";
import { Assinatura } from "@/componentes/Assinatura";
import { Navbar } from "@/componentes/Navbar";
import { ConfigurarFerias } from "./ConfigurarFerias";
import { destinoEscolhido } from "./destino-escolhido";

export const metadata = { title: "Suas férias" };

/**
 * Prancha 10: à esquerda, destino, datas, quem vai, ritmo, gostos e turnos ocupados; à direita,
 * o rascunho do assistente, para férias novas.
 * Vindo da tela Destinos, o endereço traz o destino escolhido (`?destino=` ou `?nome=`), que é
 * lido aqui no servidor. O navegador recebe o resumo dos destinos, para mostrar a foto e a frase
 * do destino, e os programas só do destino escolhido, para o rascunho: o catálogo inteiro fica
 * aqui. Férias novas sempre chegam com o destino no endereço (escolher outro passa pela tela
 * Destinos), então os programas do rascunho são sempre os certos.
 */
export default async function PaginaFerias({ searchParams }: PageProps<"/ferias">) {
  const escolhido = destinoEscolhido(await searchParams);
  return (
    <>
      {/* Vindo da tela Destinos, a aba dela continua marcada, como na prancha 10. */}
      <Navbar ativo={escolhido ? "/destinos" : "/"} />
      <main className="largura-da-pagina flex-1 pb-5 pt-6">
        <ConfigurarFerias
          escolhido={escolhido}
          destinos={resumosDosDestinos()}
          programas={programasDoDestino(escolhido?.destino_id ?? null)}
          ideias={[...IDEIAS_GENERICAS]}
        />
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
    </>
  );
}
