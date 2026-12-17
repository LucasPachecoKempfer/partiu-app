"use client";

import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { lugarParaOPrograma } from "@/dominio/assistente";
import type { AcaoDaEscolha } from "@/dominio/conversa";
import { novoId } from "@/dominio/ids";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { horarioNoTurno } from "@/dominio/rascunho";
import type { LugarSugerido } from "@/dominio/reserva-de-lugares";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import { usePerguntasDispensadas } from "@/ganchos/usePerguntasDispensadas";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import type { AvisoComDesfazer } from "../aviso-com-desfazer";
import type { ProgramasDaViagem } from "../useProgramasDaViagem";
import type { AcoesDasOpcoes } from "./OpcoesDaConversa";
import { useConversa, type ComecoDaConversa, type PerguntarAIa } from "./useConversa";

type Gravacoes = {
  adicionarPrograma: (programa: ProgramaOuIdeia, lugar: LugarSugerido) => Promise<void>;
  trocar: (saiDoTurno: Atividade, entra: AtividadeEntrada) => Promise<Atividade[] | null>;
  remarcar: (atividade: Atividade, destino: null) => Promise<Atividade | null>;
  bloquearTurno: (bloqueio: TurnoBloqueadoEntrada) => Promise<TurnoBloqueado | null>;
};

/**
 * O assistente ligado ao plano, no painel do Início e na tela própria: a conversa e o que cada
 * toque grava. Cada gravação mostra o aviso com Desfazer, como as Sugestões para você; o que
 * falha aparece no alto da tela.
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
}: {
  plano: PlanoCarregado;
  agora: Date;
  programasDaViagem: ProgramasDaViagem;
  comeco: ComecoDaConversa;
  perguntarAIa: PerguntarAIa | null;
  gravacoes: Gravacoes;
  mostrarAviso: (aviso: AvisoComDesfazer) => void;
  mostrarErro: (mensagem: string) => void;
}) {
  const { viagem, atividades } = plano;
  const [perguntasDispensadas, dispensarPergunta] = usePerguntasDispensadas(viagem.id);

  async function executar(acao: AcaoDaEscolha): Promise<boolean> {
    if (acao.tipo === "dispensar_pergunta") {
      dispensarPergunta(acao.id);
      return true;
    }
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

  /** A versão de agora da atividade: a da resposta pode ter mudado desde que foi dita. */
  function versaoAtual(atividade: Atividade): Atividade | undefined {
    return atividades.find((candidata) => candidata.id === atividade.id && !candidata.apagado_em);
  }

  const acoesDasOpcoes: AcoesDasOpcoes = {
    // O lugar é conferido de novo: outra opção da mesma resposta pode ter ocupado o turno.
    async aoAdicionar({ programa, filtro }) {
      const contexto = { viagem, atividades, bloqueados: plano.bloqueados, agora };
      const lugar = lugarParaOPrograma(programa, filtro, contexto);
      if (!lugar) {
        mostrarErro(`${programa.titulo} não cabe mais no que você pediu. Peça de novo ao assistente.`);
        return;
      }
      await gravacoes.adicionarPrograma(programa, lugar);
    },

    aoDispensar(programa) {
      programasDaViagem.dispensar(programa.id);
    },

    async aoTrocar({ atividade, programa }) {
      const atual = versaoAtual(atividade);
      if (!atual?.data || !atual.turno) {
        mostrarErro(`${atividade.titulo} mudou de lugar. Pergunte de novo "E se chover?".`);
        return;
      }
      const lugar = { data: atual.data, turno: atual.turno };
      const nova = atividadeDoPrograma(
        programa,
        { ...lugar, horario: horarioNoTurno(programa, lugar.turno) },
        { id: novoId(), viagemId: viagem.id, ordem: proximaOrdem(atividades, lugar), origem: "sugestao" },
      );
      const salvas = await gravacoes.trocar(atual, nova);
      if (!salvas) return; // o erro já aparece na tela
      mostrarAviso({
        desfazer: "trocar",
        anterior: atual,
        nova: salvas[1],
        mensagem: `${programa.titulo} entrou no lugar de ${atual.titulo}, que foi para o Se der tempo.`,
      });
    },

    async aoMover(atividade) {
      const atual = versaoAtual(atividade);
      if (!atual) return;
      const salva = await gravacoes.remarcar(atual, null);
      if (!salva) return; // o erro já aparece na tela
      mostrarAviso({ desfazer: "voltar_como_estava", anterior: atual, mensagem: `${atual.titulo} foi para o Se der tempo.` });
    },
  };

  return { conversa, acoesDasOpcoes };
}
