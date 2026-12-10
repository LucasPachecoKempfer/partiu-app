import Link from "next/link";
import { Logo } from "./Logo";
import { SeletorTamanhoTexto } from "./SeletorTamanhoTexto";

const LINKS = [
  { href: "/", rotulo: "Início" },
  { href: "/cronograma", rotulo: "Cronograma" },
  { href: "/destinos", rotulo: "Destinos" },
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
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={ativo === l.href ? "page" : undefined}
                className={`inline-block rounded-full px-5 py-2.5 font-semibold ${
                  ativo === l.href ? "bg-mar-claro text-mar" : "text-texto-suave hover:text-texto"
                }`}
              >
                {l.rotulo}
              </Link>
            </li>
          ))}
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
