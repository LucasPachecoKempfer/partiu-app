"use client";

import type { getImageProps } from "next/image";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { destinosDaBusca, textoDeBusca, type DestinoNaBusca } from "@/catalogo/busca";
import type { TipoDeDestino } from "@/catalogo/esquema";
import { Icone } from "@/componentes/Icone";

/** Os atributos do <img> que o servidor prepara (page.tsx), já sem o estilo inline. */
export type FotoPronta = Omit<ReturnType<typeof getImageProps>["props"], "style">;

export type TipoNaTela = { tipo: TipoDeDestino; rotulo: string; foto: FotoPronta; destinos: DestinoNaBusca[] };

/** Como no protótipo: três lugares por cartão, e o resto num "Mais". Assim a tela cabe em 960 px. */
const QUANTOS_APARECEM = 3;

const ESTILO_PILULA =
  "inline-flex h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-borda bg-cartao px-4 font-semibold hover:bg-branco";

/** Escreve "1 lugar", "8 lugares". */
function contagemDeLugares(quantos: number): string {
  return quantos === 1 ? "1 lugar" : `${quantos} lugares`;
}

/** O endereço de Configurar férias já com o destino escolhido (lido em ferias/destino-escolhido.ts). */
function enderecoDasFerias(parametro: { destino: string } | { nome: string }) {
  return { pathname: "/ferias", query: parametro };
}

/** Prancha 09: a busca no alto e um cartão por tipo, com os lugares do catálogo. */
export function EscolherDestino({ tipos, fotoDeCasa }: { tipos: TipoNaTela[]; fotoDeCasa: FotoPronta }) {
  const [busca, setBusca] = useState("");
  const procurado = textoDeBusca(busca);
  const buscando = procurado !== "";

  // Buscando, cada cartão mostra só o que combina, e os cartões sem nada somem.
  const cartoes = tipos
    .map((cartao) => ({ ...cartao, total: cartao.destinos.length, destinos: destinosDaBusca(cartao.destinos, busca) }))
    .filter((cartao) => !buscando || cartao.destinos.length > 0);
  const achados = cartoes.reduce((soma, cartao) => soma + cartao.destinos.length, 0);
  const mostraEmCasa = !buscando || textoDeBusca("Em casa").includes(procurado);

  return (
    <>
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-titulo-pagina">Para onde você vai?</h1>
          <p className="mt-2 text-corpo text-texto-suave">Toque num lugar para montar as suas férias com ele.</p>
        </div>
        <CampoDeBusca busca={busca} aoMudar={setBusca} />
      </header>

      {/* Conta para o leitor de tela o que a busca achou, sem tirar o foco do campo. */}
      <p aria-live="polite" className="sr-only">
        {buscando ? `${contagemDeLugares(achados)} no catálogo` : ""}
      </p>

      {buscando && achados === 0 && <SemNadaNoCatalogo busca={busca.trim()} />}

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:mt-[30px] lg:grid-cols-3">
        {cartoes.map((cartao) => (
          <CartaoDoTipo key={cartao.tipo} cartao={cartao} buscando={buscando} />
        ))}
        {mostraEmCasa && <CartaoEmCasa foto={fotoDeCasa} />}
      </div>
    </>
  );
}

function CampoDeBusca({ busca, aoMudar }: { busca: string; aoMudar: (busca: string) => void }) {
  return (
    <label className="relative block w-full md:max-w-[520px]">
      <span className="sr-only">Buscar destino</span>
      <Icone nome="lupa" className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-texto-suave" />
      <input
        type="search"
        value={busca}
        onChange={(evento) => aoMudar(evento.target.value)}
        placeholder="Digite uma cidade, praia ou serra"
        maxLength={120}
        className="h-[58px] w-full rounded-full border-[1.5px] border-borda bg-cartao pl-14 pr-6 placeholder:text-texto-suave"
      />
    </label>
  );
}

/** A busca não achou nada: o nome digitado serve como destino livre, com as ideias genéricas. */
function SemNadaNoCatalogo({ busca }: { busca: string }) {
  return (
    <div className="mt-6 flex flex-col gap-4 rounded-painel border border-borda bg-cartao p-5 sm:flex-row sm:items-center sm:justify-between">
      <p>
        <span className="font-semibold">“{busca}” ainda não está no catálogo.</span>{" "}
        <span className="text-texto-suave">Dá para planejar assim mesmo, com ideias que servem em qualquer lugar.</span>
      </p>
      <Link href={enderecoDasFerias({ nome: busca })} className={`${ESTILO_PILULA} self-start sm:self-auto`}>
        Ir para {busca}
        <Icone nome="seta" tamanho={18} />
      </Link>
    </div>
  );
}

function CartaoDoTipo({
  cartao,
  buscando,
}: {
  cartao: TipoNaTela & { total: number };
  buscando: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const idDaLista = useId();
  const sobram = cartao.destinos.length > QUANTOS_APARECEM;
  // Buscando, aparece tudo o que combinou: esconder um resultado seria confuso.
  const mostraTodos = buscando || aberto;
  const visiveis = mostraTodos ? cartao.destinos : cartao.destinos.slice(0, QUANTOS_APARECEM);

  return (
    <CartaoComFoto foto={cartao.foto} titulo={cartao.rotulo} detalhe={cartao.total > 0 ? contagemDeLugares(cartao.total) : "Em breve"}>
      {cartao.destinos.length === 0 ? (
        <p className="text-texto-suave">Os primeiros lugares chegam em breve.</p>
      ) : (
        <ul id={idDaLista} className="flex flex-wrap gap-2">
          {visiveis.map((destino) => (
            <li key={destino.slug}>
              <Link href={enderecoDasFerias({ destino: destino.slug })} className={ESTILO_PILULA}>
                {destino.nome}
              </Link>
            </li>
          ))}
          {sobram && !buscando && (
            <li>
              <button
                type="button"
                onClick={() => setAberto((atual) => !atual)}
                aria-expanded={aberto}
                aria-controls={idDaLista}
                className={`${ESTILO_PILULA} text-mar`}
              >
                {aberto ? "Menos" : `Mais ${cartao.destinos.length - QUANTOS_APARECEM}`}
                <Icone nome={aberto ? "cima" : "baixo"} tamanho={18} />
              </button>
            </li>
          )}
        </ul>
      )}
    </CartaoComFoto>
  );
}

/**
 * Férias sem viajar. "Programas perto de mim", da prancha, precisa da localização e fica para
 * a etapa 5; até lá, Em casa usa as ideias que servem em qualquer lugar.
 */
function CartaoEmCasa({ foto }: { foto: FotoPronta }) {
  return (
    <CartaoComFoto foto={foto} titulo="Em casa" detalhe="Sem viajar">
      <Link href={enderecoDasFerias({ nome: "Em casa" })} className={ESTILO_PILULA}>
        Férias em casa
      </Link>
    </CartaoComFoto>
  );
}

function CartaoComFoto({
  foto,
  titulo,
  detalhe,
  children,
}: {
  foto: FotoPronta;
  titulo: string;
  detalhe: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-painel border border-borda bg-cartao">
      {/* eslint-disable-next-line @next/next/no-img-element -- o <Image> traria o estilo inline barrado pela CSP */}
      <img {...foto} alt="" className="h-[200px] w-full object-cover" />
      <div className="px-5 pb-5 pt-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-titulo-cartao">{titulo}</h2>
          <span className="text-menor text-texto-suave">{detalhe}</span>
        </div>
        {children}
      </div>
    </section>
  );
}
