"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Botao } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import type { Chip } from "@/dominio/conversa";
import { TAMANHO_MAXIMO_DO_PEDIDO } from "@/esquemas/pedido-livre";
import type { Atividade } from "@/repositorio/tipos";
import { OpcoesDaConversa, type AcoesDasOpcoes } from "./OpcoesDaConversa";
import type { Conversa, MensagemNaTela } from "./useConversa";

/**
 * O Assistente do Início (prancha 03), por regras: a conversa anda pelos botões, e o texto
 * livre entende pedidos simples ("museu na segunda à tarde") e, com conta, pede ajuda a uma IA
 * gratuita com o que as palavras-chave não entendem. Só sugere: nada entra no
 * cronograma antes de um toque em Adicionar, Trocar, Mover ou "Sim, deixa livre".
 * É o maior bloco da tela: no desktop, cresce até o fim da janela (o pai é flex em coluna). A base
 * de 0px, e não 0%, faz a conversa longa rolar dentro do painel em vez de esticar a página.
 */
export function PainelAssistente({
  conversa,
  atividades,
  dispensados,
  ...acoes
}: {
  conversa: Conversa;
  atividades: readonly Atividade[];
  dispensados: ReadonlySet<string>;
} & AcoesDasOpcoes) {
  const { mensagens, ocupado, perguntandoAIa, iaLigada, escolher, enviarTexto, novaConversa } = conversa;
  const [texto, setTexto] = useState("");
  const fio = useRef<HTMLDivElement>(null);

  // Cada mensagem nova aparece embaixo: o fio desce até ela.
  useEffect(() => {
    const elemento = fio.current;
    if (elemento) elemento.scrollTop = elemento.scrollHeight;
  }, [mensagens.length, perguntandoAIa]);

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    enviarTexto(texto);
    setTexto("");
  }

  // Só as mensagens depois da última fala da pessoa têm botões: as de antes já foram respondidas.
  const ultimaDaPessoa = mensagens.findLastIndex((mensagem) => mensagem.autor === "pessoa");

  return (
    <section
      id="assistente"
      aria-labelledby="titulo-do-assistente"
      className="flex min-h-[440px] flex-col overflow-hidden rounded-[28px] border border-borda bg-cartao lg:min-h-[360px] lg:flex-[1_1_0px]"
    >
      <header className="flex items-center justify-between gap-4 border-b border-borda py-3.5 pl-5 pr-3 sm:pl-[26px] sm:pr-4">
        <h2 id="titulo-do-assistente" className="flex items-center gap-3 text-titulo-cartao">
          <Icone nome="brilho" tamanho={22} className="text-mar" />
          Assistente
        </h2>
        <Botao variante="texto" compacto onClick={novaConversa} disabled={ocupado}>
          Nova conversa
        </Botao>
      </header>

      <div
        ref={fio}
        role="log"
        aria-live="polite"
        aria-label="Conversa com o assistente"
        className="relative flex max-h-[560px] min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5 sm:px-[26px] lg:max-h-none"
      >
        {mensagens.map((mensagem, posicao) => (
          <Mensagem
            key={mensagem.id}
            mensagem={mensagem}
            comBotoes={posicao > ultimaDaPessoa}
            ocupado={ocupado}
            aoEscolher={escolher}
            atividades={atividades}
            dispensados={dispensados}
            {...acoes}
          />
        ))}
        {perguntandoAIa && <p className="text-corpo text-texto-suave">Pensando no seu pedido…</p>}
      </div>

      <footer className="border-t border-borda px-5 pb-5 pt-3.5 sm:px-[18px] sm:pb-[18px]">
        <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
          {/* A voz é da etapa 5: o botão fica no lugar do protótipo, desligado. */}
          <button
            type="button"
            disabled
            title="A voz chega numa próxima versão"
            className="inline-flex h-14 shrink-0 items-center gap-2 rounded-full bg-mar px-6 font-semibold text-branco disabled:opacity-50"
          >
            <Icone nome="microfone" />
            Falar
          </button>
          <form
            onSubmit={enviar}
            className="flex h-14 min-w-0 flex-1 basis-60 items-center rounded-full border-[1.5px] border-borda bg-cartao pl-5 pr-1.5 focus-within:border-mar"
          >
            <input
              type="text"
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              maxLength={TAMANHO_MAXIMO_DO_PEDIDO}
              aria-label="Escreva o que você quer fazer"
              placeholder="Ou escreva o que você quer fazer"
              className="min-w-0 flex-1 bg-transparent text-texto placeholder:text-texto-suave"
            />
            <button
              type="submit"
              disabled={!texto.trim() || ocupado}
              aria-label="Enviar"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-chip text-texto transition not-disabled:hover:bg-mar not-disabled:hover:text-branco disabled:opacity-50"
            >
              <Icone nome="seta" tamanho={18} />
            </button>
          </form>
        </div>
        {/* O aviso que o plano pede (docs/plano-etapa-3.md): quem escreve sabe que o texto pode sair do Partiu. */}
        {iaLigada && (
          <p className="mt-2 text-menor text-texto-suave">
            Para entender pedidos livres, o texto vai para um serviço de IA.
          </p>
        )}
      </footer>
    </section>
  );
}

function Mensagem({
  mensagem,
  comBotoes,
  ocupado,
  aoEscolher,
  atividades,
  dispensados,
  ...acoes
}: {
  mensagem: MensagemNaTela;
  comBotoes: boolean;
  ocupado: boolean;
  aoEscolher: (chip: Chip) => void;
  atividades: readonly Atividade[];
  dispensados: ReadonlySet<string>;
} & AcoesDasOpcoes) {
  if (mensagem.autor === "pessoa") {
    return (
      <p className="max-w-[85%] self-end rounded-[20px] rounded-br-md bg-mar-claro px-[18px] py-3 text-corpo">
        <span className="sr-only">Você: </span>
        {mensagem.texto}
      </p>
    );
  }

  const { texto, opcoes, chips } = mensagem.resposta;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-corpo">{texto}</p>
      {opcoes.length > 0 && (
        <OpcoesDaConversa opcoes={opcoes} atividades={atividades} dispensados={dispensados} {...acoes} />
      )}
      {comBotoes && chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button
              key={chip.rotulo}
              type="button"
              disabled={ocupado}
              onClick={() => aoEscolher(chip)}
              className="min-h-11 rounded-full bg-chip px-4 py-2 font-semibold text-texto transition not-disabled:hover:bg-mar-claro disabled:opacity-50"
            >
              {chip.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
