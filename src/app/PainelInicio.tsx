"use client";

import { BotaoLink } from "@/componentes/Botao";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { SemFerias } from "@/componentes/SemFerias";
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
  if (!estado.viagem) return <SemFerias />;
  return <ComViagem viagem={estado.viagem} />;
}

function ComViagem({ viagem }: { viagem: Viagem }) {
  return (
    <section>
      <h1 className="text-titulo-pagina">{viagem.nome_destino}</h1>
      <p className="mt-2 text-texto-suave">
        {periodoDaViagem(viagem.data_inicio, viagem.data_fim)}. Ritmo{" "}
        {ROTULO_RITMO[viagem.ritmo].nome.toLowerCase()}.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <BotaoLink href="/cronograma">Ver o cronograma</BotaoLink>
        <BotaoLink href="/ferias" variante="secundario">
          Editar férias
        </BotaoLink>
      </div>
    </section>
  );
}
