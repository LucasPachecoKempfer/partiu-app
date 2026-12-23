"use client";

import { useCallback, useState } from "react";
import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { novoId } from "@/dominio/ids";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { horarioNoTurno } from "@/dominio/rascunho";
import type { LugarSugerido } from "@/dominio/reserva-de-lugares";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { falhaCom, type Falha } from "@/ganchos/falha-mais-nova";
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
 * O que o Início e a tela do Assistente gravam fora da gaveta Nova atividade: o aviso com Desfazer depois de
 * cada gravação, o erro de um Adicionar, de um Desfazer ou de uma opção vencida do assistente, e o
 * próprio Adicionar de um programa do catálogo. O erro divide o alto da tela com o do cronograma:
 * aparece o mais novo (../ganchos/falha-mais-nova.ts).
 *
 * `umaGravacaoPorVez` segura os toques enquanto uma gravação não volta (./uma-gravacao-por-vez.ts),
 * e `gravando` deixa os botões apagados enquanto isso. No Início, o marcar feita e o Salvar da
 * gaveta também passam por ela, e nas duas telas o Adicionar e o Desfazer das Ideias da sua IA.
 */
export function useGravacoesComDesfazer(plano: PlanoCarregado, acoes: Desfazeres) {
  const { viagem, atividades } = plano;
  const [aviso, setAviso] = useState<AvisoComDesfazer | null>(null);
  const [falha, setFalha] = useState<Falha | null>(null);
  // Cada mensagem vira uma falha nova, mesmo repetida: assim ela volta para a frente do outro erro.
  const mostrarErro = useCallback((mensagem: string | null) => setFalha(falhaCom(mensagem)), []);
  // Estável: o aviso recomeça a contagem se o aoSumir mudar a cada render (AvisoDesfazer).
  const esconderAviso = useCallback(() => setAviso(null), []);
  const [gravando, setGravando] = useState(false);
  const [trava] = useState(() => criarUmaGravacaoPorVez(setGravando));
  const umaGravacaoPorVez = trava.gravar;

  /** Antes de uma gravação nova, o aviso e o erro da anterior saem da tela. */
  function limpar() {
    setAviso(null);
    setFalha(null);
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
      mostrarErro(`Não deu para adicionar ${programa.titulo}. Tente de novo.`);
    }
  }

  function desfazer(avisoDesfeito: AvisoComDesfazer) {
    void tocarNoDesfazer(avisoDesfeito, trava, { esconderAviso, mostrarErro }, {
      voltarComoEstava: acoes.aoVoltarComoEstava,
      apagar: acoes.aoDesfazerAdicionar,
      desbloquearTurno: acoes.aoDesbloquearTurno,
    });
  }

  return {
    aviso,
    falha,
    mostrarAviso: setAviso,
    mostrarErro,
    esconderAviso,
    limpar,
    adicionarPrograma,
    desfazer,
    gravando,
    umaGravacaoPorVez,
  };
}
