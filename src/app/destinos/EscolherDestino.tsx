"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import { destinosDaBusca, textoDeBusca } from "@/catalogo/busca";
import type { TipoDeDestino } from "@/catalogo/esquema";
import type { FotoPronta } from "@/componentes/fotos-dos-destinos";
import { Icone } from "@/componentes/Icone";
import { useViagemAtiva } from "@/ganchos/useViagemAtiva";

export type TipoNaTela = { tipo: TipoDeDestino; rotulo: string; foto: FotoPronta; destinos: ResumoDoDestino[] };

/** Como no protótipo: três lugares por cartão, e o resto num "Mais". Assim a tela cabe em 960 px. */
const QUANTOS_APARECEM = 3;

const FORMA_DA_PILULA =
  "inline-flex h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-4 font-semibold";
const ESTILO_PILULA = `${FORMA_DA_PILULA} border-borda bg-cartao hover:bg-branco`;
/** O destino das férias, cheio de mar e com o brilho do assistente, como na prancha. */
const ESTILO_PILULA_DAS_FERIAS = `${FORMA_DA_PILULA} border-mar bg-mar text-branco hover:brightness-110`;

/** Escreve "1 lugar", "8 lugares". */
function contagemDeLugares(quantos: number): string {
  return quantos === 1 ? "1 lugar" : `${quantos} lugares`;
}

/** O endereço de Configurar férias já com o destino escolhido (lido em ferias/destino-escolhido.ts). */
function enderecoDasFerias(parametro: { destino: string } | { nome: string }) {
  return { pathname: "/ferias", query: parametro };
}

/**
 * O destino do catálogo da viagem ativa, para a tela destacar. Enquanto a viagem carrega, ou se ela
 * não abrir, a tela aparece sem destaque: escolher um destino não depende dele.
 */
function useDestinoDasFerias(): string | null {
  const estado = useViagemAtiva();
  return estado.situacao === "pronta" ? (estado.viagem?.destino_id ?? null) : null;
}

/** O destino das férias vem primeiro no cartão, para não ficar escondido no "Mais". */
function comODasFeriasPrimeiro(destinos: ResumoDoDestino[], destinoDasFerias: string | null): ResumoDoDestino[] {
  const dasFerias = destinos.filter((destino) => destino.id === destinoDasFerias);
  return [...dasFerias, ...destinos.filter((destino) => destino.id !== destinoDasFerias)];
}

/** Prancha 09: a busca no alto e um cartão por tipo, com os lugares do catálogo. */
export function EscolherDestino({ tipos, fotoDeCasa }: { tipos: TipoNaTela[]; fotoDeCasa: FotoPronta }) {
  const [busca, setBusca] = useState("");
  const destinoDasFerias = useDestinoDasFerias();
  const procurado = textoDeBusca(busca);
  const buscando = procurado !== "";

  // Buscando, cada cartão mostra só o que combina, e os cartões sem nada somem.
  const cartoes = tipos
    .map((cartao) => ({
      ...cartao,
      total: cartao.destinos.length,
      destinos: comODasFeriasPrimeiro(destinosDaBusca(cartao.destinos, busca), destinoDasFerias),
    }))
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
          <CartaoDoTipo key={cartao.tipo} cartao={cartao} buscando={buscando} destinoDasFerias={destinoDasFerias} />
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
  destinoDasFerias,
}: {
  cartao: TipoNaTela & { total: number };
  buscando: boolean;
  destinoDasFerias: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  const idDaLista = useId();
  const sobram = cartao.destinos.length > QUANTOS_APARECEM;
  // Buscando, aparece tudo o que combinou: esconder um resultado seria confuso.
  const mostraTodos = buscando || aberto;
  const visiveis = mostraTodos ? cartao.destinos : cartao.destinos.slice(0, QUANTOS_APARECEM);
  const temODasFerias = cartao.destinos.some((destino) => destino.id === destinoDasFerias);

  return (
    <CartaoComFoto
      foto={cartao.foto}
      titulo={cartao.rotulo}
      detalhe={cartao.total > 0 ? contagemDeLugares(cartao.total) : "Em breve"}
      destacado={temODasFerias}
    >
      {cartao.destinos.length === 0 ? (
        <p className="text-texto-suave">Os primeiros lugares chegam em breve.</p>
      ) : (
        <ul id={idDaLista} className="flex flex-wrap gap-2">
          {visiveis.map((destino) => (
            <li key={destino.slug}>
              <PilulaDoDestino destino={destino} dasFerias={destino.id === destinoDasFerias} />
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

/** Leva a Configurar férias com o destino. O das férias aparece cheio de mar, com o brilho. */
function PilulaDoDestino({ destino, dasFerias }: { destino: ResumoDoDestino; dasFerias: boolean }) {
  return (
    <Link
      href={enderecoDasFerias({ destino: destino.slug })}
      className={dasFerias ? ESTILO_PILULA_DAS_FERIAS : ESTILO_PILULA}
    >
      {dasFerias && <Icone nome="brilho" tamanho={16} />}
      {destino.nome}
      {dasFerias && <span className="sr-only">, o destino das suas férias</span>}
    </Link>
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
  destacado = false,
  children,
}: {
  foto: FotoPronta;
  titulo: string;
  detalhe: string;
  /** O cartão do destino das férias ganha a borda de mar. */
  destacado?: boolean;
  children: ReactNode;
}) {
  const borda = destacado ? "border-mar ring-1 ring-mar" : "border-borda";
  return (
    <section className={`overflow-hidden rounded-painel border bg-cartao ${borda}`}>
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
