import Link from "next/link";
import { ViewTransition } from "react";
import { Logo } from "./Logo";
import { SeletorTamanhoTexto } from "./SeletorTamanhoTexto";

const LINKS = [
  { href: "/", rotulo: "Início", chave: "inicio" },
  { href: "/cronograma", rotulo: "Cronograma", chave: "cronograma" },
  { href: "/destinos", rotulo: "Destinos", chave: "destinos" },
];

/** Navbar do protótipo: Início, Cronograma, Destinos, botão Aa e avatar. */
export function Navbar({ ativo }: { ativo?: string }) {
  return (
    <header className="border-b border-borda bg-cartao">
      {/* A partir de 768 px, três colunas como no protótipo (1fr auto 1fr): as abas ficam no
          centro da página, não importa a largura da logo ou dos botões da direita.
          No celular não cabe tudo numa linha: logo e botões em cima, abas numa linha embaixo. */}
      <nav
        aria-label="Principal"
        className="largura-da-pagina grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-3 md:h-[76px] md:grid-cols-[1fr_auto_1fr] md:py-0"
      >
        <Link href="/" aria-label="Partiu, ir para o Início" className="justify-self-start">
          <Logo tamanho={40} />
        </Link>
        <ul className="col-span-2 row-start-2 flex items-center justify-center gap-1.5 md:col-span-1 md:col-start-2 md:row-start-1">
          {LINKS.map((link) => {
            const eAtiva = ativo === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={eAtiva ? "page" : undefined}
                  className={`relative isolate inline-block rounded-full px-4 py-2 font-semibold sm:px-5 sm:py-2.5 ${
                    eAtiva ? "text-mar" : "text-texto-suave hover:text-texto"
                  }`}
                >
                  {eAtiva && (
                    // Mesmo nome em todas as páginas: ao trocar de aba, o navegador desliza a
                    // pílula da aba antiga até a nova (estilo em globals.css, classe "aba").
                    <ViewTransition name="aba-ativa" share="aba" default="none">
                      <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full bg-mar-claro" />
                    </ViewTransition>
                  )}
                  {/* O nome da aba tem camada própria na transição, desenhada acima da pílula: sem
                      isso a pílula cobre o texto enquanto desliza. "block" faz a foto da transição
                      ter a altura da linha inteira; com span inline o texto sobe uns pixels. */}
                  <ViewTransition name={`aba-texto-${link.chave}`} share="aba-texto" default="none">
                    <span className="block">{link.rotulo}</span>
                  </ViewTransition>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="col-start-2 row-start-1 flex items-center gap-3 justify-self-end md:col-start-3">
          <SeletorTamanhoTexto />
          <span
            aria-label="Sem conta"
            role="img"
            className="inline-flex size-[42px] items-center justify-center rounded-full bg-chip font-semibold text-texto-suave"
          >
            ?
          </span>
        </div>
      </nav>
    </header>
  );
}
