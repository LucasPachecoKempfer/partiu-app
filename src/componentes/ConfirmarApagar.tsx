"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { Botao } from "./Botao";

/**
 * "Apagar “Museu do Amanhã”?", antes de apagar (pedido do Lucas em 11/12/2026). Depois de
 * confirmar ainda vem o aviso com Desfazer, para o caso de engano.
 * Usa <dialog> nativo, como a Gaveta: prende o foco, fecha com Esc e com um clique fora.
 * O foco começa em Cancelar, para um Enter sem querer não apagar nada.
 *
 * Numa cópia de "Repetir todo dia" com outras nos dias seguintes, a pergunta oferece apagar só
 * esta ou esta e as próximas. As dos dias que já passaram ficam (copiasDaquiParaFrente).
 */
export function ConfirmarApagar({
  titulo,
  proximasDaSerie = 0,
  aoConfirmar,
  aoCancelar,
}: {
  /** O título da atividade a apagar; null com a pergunta fechada. */
  titulo: string | null;
  /** Quantas cópias de "Repetir todo dia" vêm depois desta. 0 fora de uma série. */
  proximasDaSerie?: number;
  /** true quando a pessoa escolheu apagar também as próximas cópias. */
  aoConfirmar: (tambemAsProximas: boolean) => void;
  aoCancelar: () => void;
}) {
  const referencia = useRef<HTMLDialogElement>(null);
  const botaoCancelar = useRef<HTMLButtonElement>(null);
  // Onde o clique começou: arrastar de dentro da caixa até o fundo não deve fechar.
  const cliqueComecouNoFundo = useRef(false);
  const aberta = titulo !== null;
  const deSerie = proximasDaSerie > 0;

  useEffect(() => {
    const dialogo = referencia.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) {
      dialogo.showModal();
      botaoCancelar.current?.focus();
    }
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  // Fecha a caixa antes de avisar quem abriu: assim ela nunca aparece sem o título.
  function fecharE(acao: () => void) {
    referencia.current?.close();
    acao();
  }

  function lembrarOndeComecou(evento: MouseEvent<HTMLDialogElement>) {
    cliqueComecouNoFundo.current = evento.target === evento.currentTarget;
  }

  // O conteúdo ocupa a caixa inteira: um clique no próprio <dialog> caiu no fundo escurecido.
  function fecharSeClicouFora(evento: MouseEvent<HTMLDialogElement>) {
    if (cliqueComecouNoFundo.current && evento.target === evento.currentTarget) fecharE(aoCancelar);
  }

  return (
    <dialog
      ref={referencia}
      onClose={aoCancelar}
      onMouseDown={lembrarOndeComecou}
      onClick={fecharSeClicouFora}
      aria-labelledby="titulo-confirmar-apagar"
      aria-describedby="texto-confirmar-apagar"
      className="m-auto w-[min(440px,calc(100%-40px))] rounded-[24px] bg-cartao p-0 text-texto shadow-2xl backdrop:bg-texto/30"
    >
      <div className="grid gap-2 px-6 pb-2 pt-6">
        <h2 id="titulo-confirmar-apagar" className="text-titulo-cartao">
          Apagar “{titulo}”?
        </h2>
        <p id="texto-confirmar-apagar" className="text-texto-suave">
          {textoDaPergunta(proximasDaSerie)}
        </p>
      </div>
      {/* No celular os botões ficam um sobre o outro, com o Cancelar em cima, o primeiro que se vê.
          Com as três opções da série, ficam sempre um sobre o outro: lado a lado não cabem. */}
      <div className={`flex flex-col gap-3 px-6 pb-6 pt-4 ${deSerie ? "" : "sm:flex-row sm:justify-end"}`}>
        <Botao ref={botaoCancelar} variante="secundario" onClick={() => fecharE(aoCancelar)}>
          Cancelar
        </Botao>
        {deSerie ? (
          <>
            <Botao variante="secundario" onClick={() => fecharE(() => aoConfirmar(false))}>
              Só esta
            </Botao>
            <Botao variante="perigo" onClick={() => fecharE(() => aoConfirmar(true))}>
              Esta e as próximas
            </Botao>
          </>
        ) : (
          <Botao variante="perigo" onClick={() => fecharE(() => aoConfirmar(false))}>
            Apagar
          </Botao>
        )}
      </div>
    </dialog>
  );
}

function textoDaPergunta(proximasDaSerie: number): string {
  const podeDesfazer = "Se for engano, dá para desfazer logo depois.";
  if (proximasDaSerie === 0) return `A atividade sai do plano. ${podeDesfazer}`;
  const dias = proximasDaSerie === 1 ? "em mais 1 dia" : `em mais ${proximasDaSerie} dias`;
  return `Ela se repete ${dias}. Apague só esta ou também as próximas. ${podeDesfazer}`;
}
