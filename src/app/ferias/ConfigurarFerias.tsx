"use client";

import type { ResumoDoDestino } from "@/catalogo";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { useViagemAtiva } from "@/ganchos/useViagemAtiva";
import type { DestinoEscolhido } from "./destino-escolhido";
import { FormularioFerias } from "./FormularioFerias";

/** Abre a viagem ativa (se houver) e só então mostra o formulário já preenchido. */
export function ConfigurarFerias({
  escolhido,
  destinos,
  programas,
  ideias,
}: {
  escolhido: DestinoEscolhido | null;
  destinos: ResumoDoDestino[];
  programas: ProgramaOuIdeia[];
  ideias: ProgramaOuIdeia[];
}) {
  const estado = useViagemAtiva();

  if (estado.situacao === "carregando") return <Carregando />;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano motivo={estado.motivo} />;
  return (
    <FormularioFerias
      viagem={estado.viagem}
      bloqueados={estado.bloqueados}
      escolhido={escolhido}
      destinos={destinos}
      programas={programas}
      ideias={ideias}
    />
  );
}
