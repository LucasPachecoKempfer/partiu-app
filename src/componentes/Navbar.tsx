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
      <nav aria-label="Principal" className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-8 px-10">
        <Link href="/" aria-label="Partiu, ir para o Início">
          <Logo tamanho={34} />
        </Link>
        <ul className="flex flex-1 items-center gap-1">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={ativo === l.href ? "page" : undefined}
                className={`rounded-full px-4 py-2 font-semibold ${
                  ativo === l.href ? "bg-mar-claro text-mar" : "text-texto-suave hover:text-texto"
                }`}
              >
                {l.rotulo}
              </Link>
            </li>
          ))}
        </ul>
        <SeletorTamanhoTexto />
        <span
          aria-label="Sem conta"
          role="img"
          className="inline-flex size-11 items-center justify-center rounded-full bg-chip font-semibold text-texto-suave"
        >
          ?
        </span>
      </nav>
    </header>
  );
}
