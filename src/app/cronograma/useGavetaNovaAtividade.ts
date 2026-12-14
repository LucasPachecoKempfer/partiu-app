import { useRef, useState } from "react";
import { novoId } from "@/dominio/ids";
import type { LugarDaAtividade } from "@/dominio/lugar-da-atividade";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { criarIdsDaGaveta, montarAtividades, ondeVaiEntrar, type RascunhoAtividade } from "./dados-atividade";

/** O que entrou ao salvar a gaveta: a atividade (com as cópias de "Repetir todo dia") e onde. */
export type NovaAtividadeSalva = { salvas: Atividade[]; lugar: LugarDaAtividade };

/**
 * O estado da gaveta Nova atividade, para o Cronograma e o Início abrirem a mesma gaveta.
 * O rascunho é null com a gaveta fechada; `lugar` é onde a atividade vai entrar (null no
 * Se der tempo), calculado de novo a cada mudança, para a tela mostrar a prévia.
 */
export function useGavetaNovaAtividade(
  plano: PlanoCarregado,
  agora: Date,
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>,
) {
  const { viagem, atividades, bloqueados } = plano;
  const [rascunho, setRascunho] = useState<RascunhoAtividade | null>(null);
  // Cada abertura monta a gaveta do zero, sem os erros da vez anterior.
  const [aberturas, setAberturas] = useState(0);
  // A mesma contagem, lida depois de gravar: se a gaveta foi reaberta no meio, não é a mesma.
  const aberturaAtual = useRef(0);
  // Os ids desta abertura: salvar de novo depois de um erro não duplica o que já tinha entrado.
  const idsDaAbertura = useRef(criarIdsDaGaveta(novoId));
  const lugar = rascunho ? ondeVaiEntrar(rascunho, { viagem, atividades, bloqueados, agora }) : null;

  function abrir(inicial: RascunhoAtividade) {
    setRascunho(inicial);
    idsDaAbertura.current = criarIdsDaGaveta(novoId);
    aberturaAtual.current += 1;
    setAberturas(aberturaAtual.current);
  }

  /**
   * Grava e fecha. Devolve null se a gaveta foi fechada e aberta de novo enquanto gravava:
   * fechar a nova agora apagaria o que estão digitando. Se a gravação falhar, lança o erro.
   */
  async function salvar(): Promise<NovaAtividadeSalva | null> {
    if (!rascunho) return null;
    const abertura = aberturaAtual.current;
    const salvas = await aoAdicionar(montarAtividades(rascunho, lugar, { viagem, atividades, ids: idsDaAbertura.current }));
    if (aberturaAtual.current !== abertura) return null;
    setRascunho(null);
    return { salvas, lugar };
  }

  return {
    rascunho,
    lugar,
    aberturas,
    abrir,
    mudar: setRascunho,
    fechar: () => setRascunho(null),
    salvar,
  };
}
