"use client";

import { useEffect, useState } from "react";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import type { CatalogoDoAssistente } from "@/dominio/assistente";
import {
  comecarConversa,
  naoEntendeu,
  responder,
  responderAoFiltro,
  responderAoTexto,
  type AcaoDaEscolha,
  type Chip,
  type MotivoDeNaoEntender,
  type RespostaDoAssistente,
} from "@/dominio/conversa";
import { novoId } from "@/dominio/ids";
import type { FiltroDoPedido } from "@/dominio/pedido-livre";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { conversaDaAba, guardarConversaDaAba } from "./conversa-da-aba";

export type RespostaNaTela = RespostaDoAssistente<Atividade, ProgramaOuIdeia>;

export type MensagemNaTela =
  | { id: string; autor: "pessoa"; texto: string }
  | { id: string; autor: "assistente"; resposta: RespostaNaTela };

/** Onde a conversa começa: do zero, ou no "O que falta planejar?" (o "Pedir sugestões" da semana vazia). */
export type ComecoDaConversa = "abertura" | "falta_planejar";

/**
 * Pergunta à IA gratuita o que as palavras-chave não entenderam: o filtro, ou por que não deu.
 * Só existe com conta e com a chave da IA no servidor (src/app/assistente/perguntar-a-ia.ts).
 */
export type PerguntarAIa = (frase: string) => Promise<FiltroDoPedido | MotivoDeNaoEntender>;

type Opcoes = {
  plano: PlanoCarregado;
  agora: Date;
  catalogo: CatalogoDoAssistente<ProgramaOuIdeia>;
  perguntasDispensadas: ReadonlySet<string>;
  comeco: ComecoDaConversa;
  /** Grava o que a escolha pede ("Sim, deixa livre"). Devolve se deu certo. */
  aoExecutar: (acao: AcaoDaEscolha) => Promise<boolean>;
  /** null sem conta ou sem a chave da IA: o texto livre fica só com as palavras-chave. */
  perguntarAIa: PerguntarAIa | null;
};

/** A resposta quando a gravação de uma escolha falha: o erro já aparece no alto da tela. */
const NAO_DEU: RespostaNaTela = {
  texto: "Não deu para fazer isso agora. Tente de novo.",
  opcoes: [],
  chips: [{ rotulo: "Começar de novo", escolha: { tipo: "atalhos" } }],
};

/**
 * A conversa do assistente na tela. As respostas vêm de src/dominio/conversa.ts, montadas na
 * hora em que a pessoa escolhe, e ficam paradas no fio como foram ditas. A conversa segue entre
 * o painel do Início e a tela do Assistente, só na memória da aba (conversa-da-aba.ts): recomeça
 * ao recarregar, em "Nova conversa" e no "Pedir sugestões" da semana vazia.
 */
export function useConversa({ plano, agora, catalogo, perguntasDispensadas, comeco, aoExecutar, perguntarAIa }: Opcoes) {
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

  const viagemId = plano.viagem.id;
  const [mensagens, setMensagens] = useState<MensagemNaTela[]>(
    () => (comeco === "abertura" ? conversaDaAba<MensagemNaTela>(viagemId) : null) ?? inicio(comeco),
  );
  useEffect(() => {
    guardarConversaDaAba(viagemId, mensagens);
  }, [viagemId, mensagens]);
  // Enquanto uma escolha grava, ou a IA pensa num pedido, os botões e o campo esperam: dois toques
  // não bloqueiam duas vezes, e duas frases não gastam dois pedidos da IA.
  const [ocupado, setOcupado] = useState(false);
  const [perguntandoAIa, setPerguntandoAIa] = useState(false);

  async function escolher(chip: Chip) {
    if (ocupado) return;
    const { resposta, acao } = responder(chip.escolha, contexto, catalogo);
    const pergunta = mensagemDaPessoa(chip.rotulo);
    if (!acao) {
      setMensagens((anteriores) => [...anteriores, pergunta, mensagemDoAssistente(resposta)]);
      return;
    }
    setOcupado(true);
    setMensagens((anteriores) => [...anteriores, pergunta]);
    // Se a gravação lançar em vez de devolver false, a conversa não fica travada para sempre.
    let deuCerto = false;
    try {
      deuCerto = await aoExecutar(acao);
    } catch (erro) {
      console.error("Não deu para gravar a escolha da conversa", acao, erro);
    } finally {
      setOcupado(false);
    }
    setMensagens((anteriores) => [...anteriores, mensagemDoAssistente(deuCerto ? resposta : NAO_DEU)]);
  }

  /** As palavras-chave primeiro, que não custam nada; o que elas não entendem vai para a IA, se houver. */
  async function enviarTexto(frase: string) {
    const texto = frase.trim();
    if (!texto || ocupado) return;
    const pelasPalavras = responderAoTexto(texto, contexto, catalogo);
    if (pelasPalavras || !perguntarAIa) {
      const resposta = pelasPalavras ?? naoEntendeu<Atividade, ProgramaOuIdeia>("nao_entendi");
      setMensagens((anteriores) => [...anteriores, mensagemDaPessoa(texto), mensagemDoAssistente(resposta)]);
      return;
    }
    setOcupado(true);
    setPerguntandoAIa(true);
    setMensagens((anteriores) => [...anteriores, mensagemDaPessoa(texto)]);
    const entendido = await perguntarAIa(texto);
    setPerguntandoAIa(false);
    setOcupado(false);
    const resposta =
      typeof entendido === "string"
        ? naoEntendeu<Atividade, ProgramaOuIdeia>(entendido)
        : responderAoFiltro(entendido, contexto, catalogo);
    setMensagens((anteriores) => [...anteriores, mensagemDoAssistente(resposta)]);
  }

  function novaConversa() {
    if (ocupado) return;
    setMensagens(inicio("abertura"));
  }

  return { mensagens, ocupado, perguntandoAIa, iaLigada: perguntarAIa !== null, escolher, enviarTexto, novaConversa };
}

export type Conversa = ReturnType<typeof useConversa>;
