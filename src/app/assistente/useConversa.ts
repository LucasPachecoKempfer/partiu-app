"use client";

import { useState } from "react";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import type { CatalogoDoAssistente } from "@/dominio/assistente";
import {
  comecarConversa,
  responder,
  responderAoTexto,
  type AcaoDaEscolha,
  type Chip,
  type RespostaDoAssistente,
} from "@/dominio/conversa";
import { novoId } from "@/dominio/ids";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";

export type RespostaNaTela = RespostaDoAssistente<Atividade, ProgramaOuIdeia>;

export type MensagemNaTela =
  | { id: string; autor: "pessoa"; texto: string }
  | { id: string; autor: "assistente"; resposta: RespostaNaTela };

/** Onde a conversa começa: do zero, ou no "O que falta planejar?" (o "Pedir sugestões" da semana vazia). */
export type ComecoDaConversa = "abertura" | "falta_planejar";

type Opcoes = {
  plano: PlanoCarregado;
  agora: Date;
  catalogo: CatalogoDoAssistente<ProgramaOuIdeia>;
  perguntasDispensadas: ReadonlySet<string>;
  comeco: ComecoDaConversa;
  /** Grava o que a escolha pede ("Sim, deixa livre"). Devolve se deu certo. */
  aoExecutar: (acao: AcaoDaEscolha) => Promise<boolean>;
};

/** A resposta quando a gravação de uma escolha falha: o erro já aparece no alto do Início. */
const NAO_DEU: RespostaNaTela = {
  texto: "Não deu para fazer isso agora. Tente de novo.",
  opcoes: [],
  chips: [{ rotulo: "Começar de novo", escolha: { tipo: "atalhos" } }],
};

/**
 * A conversa do assistente na tela. As respostas vêm de src/dominio/conversa.ts, montadas na
 * hora em que a pessoa escolhe, e ficam paradas no fio como foram ditas. Nada é guardado: a
 * conversa recomeça ao recarregar ou em "Nova conversa" (docs/plano-etapa-3.md, decisão 5).
 */
export function useConversa({ plano, agora, catalogo, perguntasDispensadas, comeco, aoExecutar }: Opcoes) {
  const contexto = { viagem: plano.viagem, atividades: plano.atividades, bloqueados: plano.bloqueados, agora };

  function mensagemDoAssistente(resposta: RespostaNaTela): MensagemNaTela {
    return { id: novoId(), autor: "assistente", resposta };
  }

  function mensagemDaPessoa(texto: string): MensagemNaTela {
    return { id: novoId(), autor: "pessoa", texto };
  }

  function inicio(comoComecar: ComecoDaConversa): MensagemNaTela[] {
    if (comoComecar === "falta_planejar") {
      return [mensagemDoAssistente(responder({ tipo: "falta_planejar" }, contexto, catalogo).resposta)];
    }
    return comecarConversa<Atividade, ProgramaOuIdeia>(contexto, perguntasDispensadas).map(mensagemDoAssistente);
  }

  const [mensagens, setMensagens] = useState<MensagemNaTela[]>(() => inicio(comeco));
  // Enquanto uma escolha grava, os botões da conversa esperam: dois toques não bloqueiam duas vezes.
  const [gravando, setGravando] = useState(false);

  async function escolher(chip: Chip) {
    if (gravando) return;
    const { resposta, acao } = responder(chip.escolha, contexto, catalogo);
    const pergunta = mensagemDaPessoa(chip.rotulo);
    if (!acao) {
      setMensagens((anteriores) => [...anteriores, pergunta, mensagemDoAssistente(resposta)]);
      return;
    }
    setGravando(true);
    setMensagens((anteriores) => [...anteriores, pergunta]);
    const deuCerto = await aoExecutar(acao);
    setGravando(false);
    setMensagens((anteriores) => [...anteriores, mensagemDoAssistente(deuCerto ? resposta : NAO_DEU)]);
  }

  function enviarTexto(frase: string) {
    const texto = frase.trim();
    if (!texto || gravando) return;
    const resposta = responderAoTexto(texto, contexto, catalogo);
    setMensagens((anteriores) => [...anteriores, mensagemDaPessoa(texto), mensagemDoAssistente(resposta)]);
  }

  function novaConversa() {
    if (gravando) return;
    setMensagens(inicio("abertura"));
  }

  return { mensagens, gravando, escolher, enviarTexto, novaConversa };
}

export type Conversa = ReturnType<typeof useConversa>;
