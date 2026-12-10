"use client";

import { BotaoLink } from "@/componentes/Botao";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { Icone } from "@/componentes/Icone";
import { periodoDaViagem } from "@/dominio/datas";
import { ROTULO_RITMO } from "@/dominio/tipos";
import { useViagemAtiva } from "@/ganchos/useViagemAtiva";
import type { Viagem } from "@/repositorio/tipos";

/**
 * O Início por enquanto: convida a planejar ou mostra as férias salvas.
 * Os três turnos de hoje (prancha 03) vêm depois; veja "Início com os três turnos do dia" em docs/plano-mvp.md.
 */
export function PainelInicio() {
  const estado = useViagemAtiva();

  if (estado.situacao === "carregando") return null;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano />;
  if (!estado.viagem) return <SemViagem />;
  return <ComViagem viagem={estado.viagem} />;
}

function SemViagem() {
  return (
    <section className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-mar-claro text-mar">
        <Icone nome="cal" tamanho={26} />
      </span>
      <h1 className="mt-5 text-titulo-secao">Para onde vocês vão?</h1>
      <p className="mt-2 text-texto-suave">
        Escolha as datas e o ritmo das férias. Depois é só encaixar os programas na manhã, na tarde e
        na noite de cada dia.
      </p>
      <BotaoLink href="/ferias" className="mt-6">
        Planejar as férias
      </BotaoLink>
    </section>
  );
}

function ComViagem({ viagem }: { viagem: Viagem }) {
  return (
    <section>
      <h1 className="text-titulo-pagina">{viagem.nome_destino}</h1>
      <p className="mt-2 text-texto-suave">
        {periodoDaViagem(viagem.data_inicio, viagem.data_fim)}. Ritmo{" "}
        {ROTULO_RITMO[viagem.ritmo].nome.toLowerCase()}.
      </p>
      <BotaoLink href="/ferias" variante="secundario" className="mt-6">
        Editar férias
      </BotaoLink>
    </section>
  );
}
