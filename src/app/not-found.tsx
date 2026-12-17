import type { Metadata } from "next";
import { Assinatura } from "@/componentes/Assinatura";
import { BotaoLink } from "@/componentes/Botao";
import { Navbar } from "@/componentes/Navbar";

export const metadata: Metadata = { title: "Página não encontrada" };

/**
 * O 404 do Partiu. Na raiz do app/, vale para qualquer endereço que não seja uma rota nossa
 * (e para quem chamar notFound()). O Next devolve o status 404 e marca a página como noindex.
 * Fica como Server Component: o Next manda este arquivo junto com todas as páginas do site.
 */
export default function PaginaNaoEncontrada() {
  return (
    <>
      <Navbar />
      <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
        <section className="mx-auto mt-16 max-w-md text-center">
          {/* O número é só enfeite: o título já diz o que aconteceu ao leitor de tela. */}
          <p aria-hidden="true" className="font-titulo text-[96px] font-bold leading-none text-coral">
            404
          </p>
          <h1 className="mt-4 text-titulo-secao">Esta página não existe</h1>
          <p className="mt-2 text-texto-suave">
            O endereço pode ter sido digitado errado, ou a página mudou de lugar. Seu plano continua salvo.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <BotaoLink href="/">Ir para o Início</BotaoLink>
            <BotaoLink href="/cronograma" variante="secundario">
              Ver o cronograma
            </BotaoLink>
          </div>
        </section>
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
    </>
  );
}
