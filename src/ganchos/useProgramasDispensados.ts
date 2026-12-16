"use client";

import { useState } from "react";
import { z } from "zod";
import { id } from "@/esquemas/comum";

/** Bem mais que os programas de um destino com as ideias genéricas; o teto só segura lixo. */
const MAXIMO_GUARDADO = 500;

const listaGuardada = z.array(id).max(MAXIMO_GUARDADO);

/**
 * Os programas do catálogo que a pessoa dispensou com "Agora não" nesta viagem. Ficam guardados
 * no navegador, nos dois modos, para o mesmo programa não voltar a cada visita ao Início
 * (docs/plano-etapa-3.md, decisão 6). Não vão para a conta: são só uma preferência de tela.
 */
export function useProgramasDispensados(viagemId: string) {
  const [dispensados, setDispensados] = useState<ReadonlySet<string>>(
    () => new Set(lerDispensados(lerDoNavegador(chaveDaViagem(viagemId)))),
  );

  function dispensar(programaId: string) {
    const novos = new Set(dispensados).add(programaId);
    setDispensados(novos);
    guardarNoNavegador(chaveDaViagem(viagemId), JSON.stringify([...novos].slice(-MAXIMO_GUARDADO)));
  }

  return [dispensados, dispensar] as const;
}

function chaveDaViagem(viagemId: string): string {
  return `partiu-agora-nao-${viagemId}`;
}

/**
 * A lista guardada, ou vazia quando não há nada ou o que há não é uma lista de ids (editado à
 * mão, ou de uma versão antiga). Nesse caso a pessoa só volta a ver os programas que dispensou.
 */
export function lerDispensados(texto: string | null): string[] {
  if (!texto) return [];
  try {
    const lida = listaGuardada.safeParse(JSON.parse(texto));
    return lida.success ? lida.data : [];
  } catch {
    return []; // não era JSON
  }
}

// O navegador pode recusar o localStorage (modo privado de alguns navegadores, cota cheia). Sem
// ele, o "Agora não" vale até recarregar a página, como o das atividades.
function lerDoNavegador(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch (erro) {
    console.warn("Não deu para ler os programas dispensados", erro);
    return null;
  }
}

function guardarNoNavegador(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch (erro) {
    console.warn("Não deu para guardar os programas dispensados", erro);
  }
}
