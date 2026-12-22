import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { cabeNaTroca, lugarParaOPrograma } from "@/dominio/assistente";
import { novoId } from "@/dominio/ids";
import { turnoJaComecou } from "@/dominio/plano";
import { proximaOrdem } from "@/dominio/lugar-da-atividade";
import { horarioNoTurno } from "@/dominio/rascunho";
import type { LugarSugerido } from "@/dominio/reserva-de-lugares";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import type { AvisoComDesfazer } from "../aviso-com-desfazer";
import type { UmaGravacaoPorVez } from "../uma-gravacao-por-vez";
import type { AcoesDasOpcoes } from "./OpcoesDaConversa";

/** O que os toques do assistente gravam. Quem falha já mostra o próprio erro e devolve null. */
export type GravacoesDoAssistente = {
  /** Limpa os avisos antes de gravar, como as Sugestões para você. */
  adicionarPrograma: (programa: ProgramaOuIdeia, lugar: LugarSugerido) => Promise<void>;
  trocar: (saiDoTurno: Atividade, entra: AtividadeEntrada) => Promise<Atividade[] | null>;
  remarcar: (atividade: Atividade, destino: null) => Promise<Atividade | null>;
  bloquearTurno: (bloqueio: TurnoBloqueadoEntrada) => Promise<TurnoBloqueado | null>;
};

/** Os botões da lista; o `gravando` de AcoesDasOpcoes vem de quem segura um toque por vez. */
export type BotoesDasOpcoes = Omit<AcoesDasOpcoes, "gravando">;

export type DependenciasDasOpcoes = {
  plano: PlanoCarregado;
  agora: Date;
  gravacoes: Omit<GravacoesDoAssistente, "bloquearTurno">;
  dispensarPrograma: (programaId: string) => void;
  mostrarAviso: (aviso: AvisoComDesfazer) => void;
  mostrarErro: (mensagem: string) => void;
  limparAvisos: () => void;
};

/**
 * O que cada botão da lista de uma resposta faz: Adicionar, x, Trocar e Mover. Cada toque confere
 * de novo o plano de agora, que pode ter mudado desde a resposta. Um toque recusado só mostra o
 * erro dele, e o Desfazer do toque anterior continua na tela; os avisos velhos saem logo antes de
 * gravar, para não esconderem o resultado novo.
 */
export function criarAcoesDasOpcoes({
  plano,
  agora,
  gravacoes,
  dispensarPrograma,
  mostrarAviso,
  mostrarErro,
  limparAvisos,
}: DependenciasDasOpcoes): BotoesDasOpcoes {
  const { viagem, atividades } = plano;

  /** A versão de agora da atividade: a da resposta pode ter mudado desde que foi dita. */
  function versaoAtual(atividade: Atividade): Atividade | undefined {
    return atividades.find((candidata) => candidata.id === atividade.id && !candidata.apagado_em);
  }

  return {
    // Outra opção da mesma resposta pode ter ocupado o turno.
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
      dispensarPrograma(programa.id);
    },

    async aoTrocar({ atividade, programa }) {
      const atual = versaoAtual(atividade);
      if (!atual?.data || !atual.turno || atual.estado !== "planejada") {
        mostrarErro(`${atividade.titulo} mudou desde a resposta. Pergunte de novo "E se chover?".`);
        return;
      }
      const lugar = { data: atual.data, turno: atual.turno };
      if (turnoJaComecou(lugar.data, lugar.turno, agora, viagem.fuso)) {
        mostrarErro(`O turno de ${atual.titulo} já começou. Pergunte de novo "E se chover?".`);
        return;
      }
      // O turno pode ter ganhado outro programa, ou a atividade pode ter ido para outro turno.
      if (!programa.turnos.includes(lugar.turno) || !cabeNaTroca({ ...atual, ...lugar }, programa, plano)) {
        mostrarErro(`${programa.titulo} não cabe mais no lugar de ${atual.titulo}. Pergunte de novo "E se chover?".`);
        return;
      }
      limparAvisos();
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

    // Só sai do dia o que ainda está planejado nele: o que foi feito não volta a ser planejado.
    async aoMover(atividade) {
      const atual = versaoAtual(atividade);
      if (!atual?.data || atual.estado !== "planejada") {
        mostrarErro(`${atividade.titulo} mudou desde a resposta. Peça de novo ao assistente.`);
        return;
      }
      limparAvisos();
      const salva = await gravacoes.remarcar(atual, null);
      if (!salva) return; // o erro já aparece na tela
      mostrarAviso({ desfazer: "voltar_como_estava", anterior: atual, mensagem: `${atual.titulo} foi para o Se der tempo.` });
    },
  };
}

/**
 * Adicionar, Trocar e Mover gravam um de cada vez (umaGravacaoPorVez, de useGravacoesComDesfazer);
 * o x só guarda no navegador que a pessoa dispensou o programa, e não espera.
 */
export function comUmaGravacaoPorVez(
  botoes: BotoesDasOpcoes,
  umaGravacaoPorVez: UmaGravacaoPorVez["gravar"],
  gravando: boolean,
): AcoesDasOpcoes {
  return {
    ...botoes,
    aoAdicionar: (opcao) => umaGravacaoPorVez(() => botoes.aoAdicionar(opcao)),
    aoTrocar: (opcao) => umaGravacaoPorVez(() => botoes.aoTrocar(opcao)),
    aoMover: (atividade) => umaGravacaoPorVez(() => botoes.aoMover(atividade)),
    gravando,
  };
}
