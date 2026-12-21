"use client";

import { useRef, useState } from "react";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { novoId } from "@/dominio/ids";
import { datasSaoValidas } from "@/dominio/periodo";
import {
  acrescentarAoRascunho,
  chaveDoItem,
  programaParaAcrescentar,
  rascunhoComAjustes,
  sobraProgramaNoTurno,
  tirarDoRascunho,
  type AjustesDoRascunho,
} from "@/dominio/rascunho";
import { TURNOS, type Turno } from "@/dominio/tipos";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { RascunhoDasFerias } from "./dados-ferias";
import { atividadesDoRascunho, diasNaTela, type ItemNaTela } from "./rascunho-do-assistente";

const SEM_AJUSTES: AjustesDoRascunho<ProgramaOuIdeia> = { tirados: [], acrescentados: [] };

/**
 * O rascunho do assistente enquanto a pessoa preenche as férias. Ele é remontado a cada mudança
 * no formulário (datas, ritmo, gostos, turnos ocupados), sem perder o que a pessoa tirou.
 */
export function useRascunhoDoAssistente({
  ligado,
  ferias,
  bloqueios,
  programas,
  ideias,
}: {
  /** Desligado, não monta nada: as férias que já existem não têm rascunho. */
  ligado: boolean;
  ferias: RascunhoDasFerias;
  /** Os turnos ocupados dentro das datas. */
  bloqueios: readonly TurnoBloqueadoEntrada[];
  programas: readonly ProgramaOuIdeia[];
  ideias: readonly ProgramaOuIdeia[];
}) {
  const [semente, setSemente] = useState(1);
  const [ajustes, setAjustes] = useState(SEM_AJUSTES);
  // O relógio de quando a tela abriu: com o de cada desenho, o rascunho mudaria sozinho.
  const [agora] = useState(() => new Date());
  // A mesma id para o mesmo item em todas as tentativas de salvar.
  const idsDosItens = useRef(new Map<string, string>());

  const datasValidas = datasSaoValidas(ferias.data_inicio, ferias.data_fim);
  const montar = ligado && datasValidas;
  const fontes = { programas, ideias, gostos: ferias.gostos };
  const pedido = { ...fontes, viagem: ferias, bloqueados: bloqueios, semente, agora };
  const itens = montar ? rascunhoComAjustes(pedido, ajustes) : [];

  const sobraPrograma = Object.fromEntries(
    TURNOS.map((turno) => [turno, sobraProgramaNoTurno(turno, itens, ajustes, fontes)]),
  ) as Record<Turno, boolean>;

  function tirar(item: ItemNaTela) {
    setAjustes((atuais) => tirarDoRascunho(atuais, item));
  }

  function acrescentar(lugar: { data: string; turno: Turno }) {
    const novo = programaParaAcrescentar(lugar, itens, ajustes, pedido);
    if (novo) setAjustes((atuais) => acrescentarAoRascunho(atuais, novo));
  }

  /** Outra semente, outro sorteio. O que a pessoa tirou ou acrescentou fica para trás. */
  function gerarDeNovo() {
    setSemente((atual) => atual + 1);
    setAjustes(SEM_AJUSTES);
  }

  function idDoItem(item: ItemNaTela): string {
    const chave = chaveDoItem(item);
    const guardada = idsDosItens.current.get(chave);
    if (guardada) return guardada;
    const nova = novoId();
    idsDosItens.current.set(chave, nova);
    return nova;
  }

  return {
    datasValidas,
    quantidade: itens.length,
    dias: montar
      ? diasNaTela(itens, { inicio: ferias.data_inicio, fim: ferias.data_fim }, bloqueios, { agora, fuso: ferias.fuso })
      : [],
    sobraPrograma,
    tirar,
    acrescentar,
    gerarDeNovo,
    atividadesParaSalvar: () => atividadesDoRascunho(itens, ferias.id, idDoItem),
  };
}

export type RascunhoDoAssistente = ReturnType<typeof useRascunhoDoAssistente>;
