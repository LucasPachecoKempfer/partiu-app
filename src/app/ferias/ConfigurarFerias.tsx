"use client";

import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { useViagemAtiva } from "@/ganchos/useViagemAtiva";
import { FormularioFerias } from "./FormularioFerias";

/** Abre a viagem ativa (se houver) e só então mostra o formulário já preenchido. */
export function ConfigurarFerias() {
  const estado = useViagemAtiva();

  if (estado.situacao === "carregando") return <Carregando />;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano motivo={estado.motivo} />;
  return <FormularioFerias viagem={estado.viagem} bloqueados={estado.bloqueados} />;
}
