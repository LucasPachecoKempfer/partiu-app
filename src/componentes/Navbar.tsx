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
      {/* Três colunas como no protótipo (1fr auto 1fr): as abas ficam no centro da página,
          não importa a largura da logo ou dos botões da direita. */}
      <nav
        aria-label="Principal"
        className="mx-auto grid h-[76px] max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-6 px-12"
      >
        <Link href="/" aria-label="Partiu, ir para o Início" className="justify-self-start">
          <Logo tamanho={40} />
        </Link>
        <ul className="flex items-center gap-1.5">
          {LINKS.map((link) => {
            const eAtiva = ativo === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={eAtiva ? "page" : undefined}
                  className={`relative isolate inline-block rounded-full px-5 py-2.5 font-semibold ${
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
        <div className="flex items-center gap-3 justify-self-end">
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
