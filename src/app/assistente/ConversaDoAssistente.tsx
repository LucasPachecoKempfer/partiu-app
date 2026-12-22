"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { focoSePerdeu } from "@/componentes/foco";
import { Icone } from "@/componentes/Icone";
import type { Chip } from "@/dominio/conversa";
import { TAMANHO_MAXIMO_DO_PEDIDO } from "@/esquemas/pedido-livre";
import type { Atividade } from "@/repositorio/tipos";
import { OpcoesDaConversa, type AcoesDasOpcoes } from "./OpcoesDaConversa";
import type { Conversa, MensagemNaTela } from "./useConversa";

/**
 * As peças da conversa que o painel do Início (prancha 03) e a tela do Assistente (prancha 04)
 * usam igual: o fio das mensagens e o campo com Falar. Cada tela põe as duas na sua moldura.
 */

/** Quem desenha o fio: a conversa, o plano (para marcar o que já entrou) e o que cada toque faz. */
export type PropsDoFio = {
  conversa: Conversa;
  atividades: readonly Atividade[];
  dispensados: ReadonlySet<string>;
} & AcoesDasOpcoes;

/**
 * As mensagens, que rolam dentro da caixa. `className` dá o tamanho e o espaço de cada tela; as
 * mensagens ficam numa coluna de até `larguraDaColuna`.
 */
export function FioDaConversa({
  conversa,
  atividades,
  dispensados,
  className,
  larguraDaColuna = "",
  ...acoes
}: PropsDoFio & { className: string; larguraDaColuna?: string }) {
  const { mensagens, ocupado, perguntandoAIa, escolher } = conversa;
  const fio = useRef<HTMLDivElement>(null);

  // Cada mensagem nova aparece embaixo: o fio desce até ela.
  useEffect(() => {
    const elemento = fio.current;
    if (elemento) elemento.scrollTop = elemento.scrollHeight;
  }, [mensagens.length, perguntandoAIa]);

  // O chip tocado some com os outros da mesma mensagem, e o foco iria para o topo da página. Ele
  // espera no fio e, quando a resposta chega, vai para o primeiro botão dela. Não mexe no foco ao
  // abrir a tela nem quando a pessoa está no campo de texto.
  const quantasMensagens = useRef(mensagens.length);
  useEffect(() => {
    const elemento = fio.current;
    if (mensagens.length === quantasMensagens.current) return;
    quantasMensagens.current = mensagens.length;
    if (!elemento || !focoSePerdeu(elemento)) return;
    const primeiroChip = elemento.querySelector<HTMLButtonElement>("button[data-chip]:not(:disabled)");
    (primeiroChip ?? elemento).focus();
  }, [mensagens.length]);

  // Só as mensagens depois da última fala da pessoa têm botões: as de antes já foram respondidas.
  const ultimaDaPessoa = mensagens.findLastIndex((mensagem) => mensagem.autor === "pessoa");

  return (
    <div
      ref={fio}
      role="log"
      aria-live="polite"
      aria-label="Conversa com o assistente"
      tabIndex={-1}
      className={`overflow-y-auto ${className}`}
    >
      <div className={`mx-auto flex w-full flex-col gap-4 ${larguraDaColuna}`}>
        {mensagens.map((mensagem, posicao) => (
          <Mensagem
            key={mensagem.id}
            mensagem={mensagem}
            comBotoes={posicao > ultimaDaPessoa}
            ocupado={ocupado || acoes.gravando}
            aoEscolher={escolher}
            atividades={atividades}
            dispensados={dispensados}
            {...acoes}
          />
        ))}
        {perguntandoAIa && <p className="text-corpo text-texto-suave">Pensando no seu pedido…</p>}
      </div>
    </div>
  );
}

/** Falar (desligado até a etapa 5) e o campo do texto livre. */
export function CampoDoAssistente({ conversa }: { conversa: Conversa }) {
  const { ocupado, enviarTexto } = conversa;
  const [texto, setTexto] = useState("");

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    enviarTexto(texto);
    setTexto("");
  }

  return (
    <div className="flex items-center gap-3">
      {/* A voz é da etapa 5: o botão fica no lugar do protótipo, desligado. No celular, só o
          ícone, para o campo caber na mesma linha e sobrar altura para a conversa. */}
      <button
        type="button"
        disabled
        title="A voz chega numa próxima versão"
        className="inline-flex size-14 shrink-0 items-center justify-center gap-2 rounded-full bg-mar font-semibold text-branco disabled:opacity-50 sm:w-auto sm:px-6"
      >
        <Icone nome="microfone" />
        <span className="sr-only sm:not-sr-only">Falar</span>
      </button>
      <form
        onSubmit={enviar}
        className="flex h-14 min-w-0 flex-1 items-center rounded-full border-[1.5px] border-borda bg-cartao pl-5 pr-1.5 focus-within:border-mar"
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
  );
}

/** O aviso que o plano pede (docs/plano-etapa-3.md): quem escreve sabe que o texto pode sair do Partiu. */
export const AVISO_DA_IA = "Para entender pedidos livres, o texto vai para um serviço de IA.";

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
              data-chip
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
