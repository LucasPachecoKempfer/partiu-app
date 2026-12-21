"use client";

import type { AcaoDaEscolha } from "@/dominio/conversa";
import { novoId } from "@/dominio/ids";
import { fraseDoLugar } from "@/dominio/lugar-da-atividade";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import { usePerguntasDispensadas } from "@/ganchos/usePerguntasDispensadas";
import type { AvisoComDesfazer } from "../aviso-com-desfazer";
import type { ProgramasDaViagem } from "../useProgramasDaViagem";
import { criarAcoesDasOpcoes, type GravacoesDoAssistente } from "./acoes-das-opcoes";
import { useConversa, type ComecoDaConversa, type PerguntarAIa } from "./useConversa";

/**
 * O assistente ligado ao plano, no painel do Início e na tela própria: a conversa e o que cada
 * toque grava. Cada gravação mostra o aviso com Desfazer, como as Sugestões para você; o que
 * falha aparece no alto da tela.
 *
 * `limparAvisos` tira da tela o aviso e o erro do toque anterior logo antes de cada gravação: um
 * erro velho no alto esconderia o resultado da nova. Os botões da lista de uma resposta estão em
 * ./acoes-das-opcoes.ts.
 */
export function useAssistenteDoPlano({
  plano,
  agora,
  programasDaViagem,
  comeco,
  perguntarAIa,
  gravacoes,
  mostrarAviso,
  mostrarErro,
  limparAvisos,
}: {
  plano: PlanoCarregado;
  agora: Date;
  programasDaViagem: ProgramasDaViagem;
  comeco: ComecoDaConversa;
  perguntarAIa: PerguntarAIa | null;
  gravacoes: GravacoesDoAssistente;
  mostrarAviso: (aviso: AvisoComDesfazer) => void;
  mostrarErro: (mensagem: string) => void;
  limparAvisos: () => void;
}) {
  const { viagem } = plano;
  const [perguntasDispensadas, dispensarPergunta] = usePerguntasDispensadas(viagem.id);

  async function executar(acao: AcaoDaEscolha): Promise<boolean> {
    if (acao.tipo === "dispensar_pergunta") {
      dispensarPergunta(acao.id);
      return true;
    }
    limparAvisos();
    const { data, turno, motivo } = acao;
    const bloqueio = await gravacoes.bloquearTurno({ id: novoId(), viagem_id: viagem.id, data, turno, motivo });
    if (!bloqueio) return false;
    mostrarAviso({ desfazer: "desbloquear", bloqueio, mensagem: `Turno livre ${fraseDoLugar({ data, turno })}.` });
    return true;
  }

  const conversa = useConversa({
    plano,
    agora,
    catalogo: { programas: programasDaViagem.programas, gostos: viagem.gostos, dispensados: programasDaViagem.dispensados },
    perguntasDispensadas,
    comeco,
    aoExecutar: executar,
    perguntarAIa,
  });

  const acoesDasOpcoes = criarAcoesDasOpcoes({
    plano,
    agora,
    gravacoes,
    dispensarPrograma: programasDaViagem.dispensar,
    mostrarAviso,
    mostrarErro,
    limparAvisos,
  });

  return { conversa, acoesDasOpcoes };
}
