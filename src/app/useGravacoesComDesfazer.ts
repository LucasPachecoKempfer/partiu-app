"use client";

import { useCallback, useState } from "react";
import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { novoId } from "@/dominio/ids";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { horarioNoTurno } from "@/dominio/rascunho";
import type { LugarSugerido } from "@/dominio/reserva-de-lugares";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { tocarNoDesfazer, type AvisoComDesfazer } from "./aviso-com-desfazer";
import { criarUmaGravacaoPorVez } from "./uma-gravacao-por-vez";

type Desfazeres = {
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>;
  aoVoltarComoEstava: (anterior: Atividade) => Promise<Atividade | null>;
  /** Devolve se deu certo. */
  aoDesfazerAdicionar: (ids: string[]) => Promise<boolean>;
  aoDesbloquearTurno: (bloqueioId: string) => Promise<void>;
};

/**
 * O que o Início e a tela do Assistente gravam fora da gaveta: o aviso com Desfazer depois de
 * cada gravação, o erro no alto da tela quando um Adicionar falha e o próprio Adicionar de um
 * programa do catálogo.
 *
 * `umaGravacaoPorVez` segura os toques enquanto uma gravação não volta (./uma-gravacao-por-vez.ts),
 * e `gravando` deixa os botões apagados enquanto isso.
 */
export function useGravacoesComDesfazer(plano: PlanoCarregado, acoes: Desfazeres) {
  const { viagem, atividades } = plano;
  const [aviso, setAviso] = useState<AvisoComDesfazer | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Estável: o aviso recomeça a contagem se o aoSumir mudar a cada render (AvisoDesfazer).
  const esconderAviso = useCallback(() => setAviso(null), []);
  const [gravando, setGravando] = useState(false);
  const [trava] = useState(() => criarUmaGravacaoPorVez(setGravando));
  const umaGravacaoPorVez = trava.gravar;

  /** Antes de uma gravação nova, o aviso e o erro da anterior saem da tela. */
  function limpar() {
    setAviso(null);
    setErro(null);
  }

  /** Um programa do catálogo vira uma atividade nova, com origem "sugestao"; Desfazer apaga. */
  async function adicionarPrograma(programa: ProgramaOuIdeia, lugar: LugarSugerido) {
    limpar();
    const nova = atividadeDoPrograma(
      programa,
      { ...lugar, horario: horarioNoTurno(programa, lugar.turno) },
      { id: novoId(), viagemId: viagem.id, ordem: proximaOrdem(atividades, lugar), origem: "sugestao" },
    );
    try {
      const salvas = await acoes.aoAdicionar([nova]);
      setAviso({ desfazer: "apagar", salvas, mensagem: `${programa.titulo} entrou ${fraseDoLugar(lugar)}.` });
    } catch (falha) {
      console.error("Não deu para adicionar o programa", programa.id, falha);
      setErro(`Não deu para adicionar ${programa.titulo}. Tente de novo.`);
    }
  }

  function desfazer(avisoDesfeito: AvisoComDesfazer) {
    void tocarNoDesfazer(avisoDesfeito, trava, { esconderAviso, mostrarErro: setErro }, {
      voltarComoEstava: acoes.aoVoltarComoEstava,
      apagar: acoes.aoDesfazerAdicionar,
      desbloquearTurno: acoes.aoDesbloquearTurno,
    });
  }

  return {
    aviso,
    erro,
    mostrarAviso: setAviso,
    mostrarErro: setErro,
    esconderAviso,
    limpar,
    adicionarPrograma,
    desfazer,
    gravando,
    umaGravacaoPorVez,
  };
}
