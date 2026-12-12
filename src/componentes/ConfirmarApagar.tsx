"use client";

import { Botao } from "./Botao";
import { CaixaDeDialogo } from "./CaixaDeDialogo";

/**
 * "Apagar “Museu do Amanhã”?", antes de apagar (pedido do Lucas em 11/12/2026). Depois de
 * confirmar ainda vem o aviso com Desfazer, para o caso de engano.
 * O foco começa em Cancelar, para um Enter sem querer não apagar nada; Esc e um clique fora
 * também cancelam (CaixaDeDialogo).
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
  const deSerie = proximasDaSerie > 0;

  return (
    <CaixaDeDialogo
      aberta={titulo !== null}
      aoFechar={aoCancelar}
      idDoTitulo="titulo-confirmar-apagar"
      idDaDescricao="texto-confirmar-apagar"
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
        <Botao data-foco-inicial variante="secundario" onClick={aoCancelar}>
          Cancelar
        </Botao>
        {deSerie ? (
          <>
            <Botao variante="secundario" onClick={() => aoConfirmar(false)}>
              Só esta
            </Botao>
            <Botao variante="perigo" onClick={() => aoConfirmar(true)}>
              Esta e as próximas
            </Botao>
          </>
        ) : (
          <Botao variante="perigo" onClick={() => aoConfirmar(false)}>
            Apagar
          </Botao>
        )}
      </div>
    </CaixaDeDialogo>
  );
}

function textoDaPergunta(proximasDaSerie: number): string {
  const podeDesfazer = "Se for engano, dá para desfazer logo depois.";
  if (proximasDaSerie === 0) return `A atividade sai do plano. ${podeDesfazer}`;
  const dias = proximasDaSerie === 1 ? "em mais 1 dia" : `em mais ${proximasDaSerie} dias`;
  return `Ela se repete ${dias}. Apague só esta ou também as próximas. ${podeDesfazer}`;
}
