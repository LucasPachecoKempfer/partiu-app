"use client";

import { useSyncExternalStore } from "react";
import { periodoDaViagem } from "@/dominio/datas";
import { assinarPergunta, perguntaAberta } from "@/repositorio/migracao/pergunta-qual-plano";
import type { Viagem } from "@/repositorio/tipos";
import { CaixaDeDialogo } from "./CaixaDeDialogo";

/**
 * "Qual plano quer ver agora?": aparece depois de entrar, quando o plano sem conta subiu e a conta
 * já tinha outra viagem ativa (docs/modelo-de-dados.md). As duas ficam guardadas na conta; a
 * escolhida vira a ativa. Esc ou um clique fora deixam a da conta, como estava.
 * A tela por trás espera a resposta para abrir, já com a viagem escolhida.
 */
export function PerguntaQualPlano() {
  const pergunta = useSyncExternalStore(assinarPergunta, perguntaAberta, () => null);

  return (
    <CaixaDeDialogo
      aberta={pergunta !== null}
      aoFechar={() => pergunta?.responder(pergunta.daConta.id)}
      idDoTitulo="titulo-qual-plano"
      idDaDescricao="texto-qual-plano"
    >
      {pergunta && (
        <div className="grid gap-4 p-6">
          <div className="grid gap-2">
            <h2 id="titulo-qual-plano" className="text-titulo-cartao">
              Qual plano quer ver agora?
            </h2>
            <p id="texto-qual-plano" className="text-texto-suave">
              O plano deste navegador foi para a sua conta, que já tinha outro. Os dois ficam guardados.
            </p>
          </div>
          <OpcaoDeViagem
            viagem={pergunta.doNavegador}
            origem="Feito neste navegador, sem conta"
            aoEscolher={() => pergunta.responder(pergunta.doNavegador.id)}
            focoInicial
          />
          <OpcaoDeViagem
            viagem={pergunta.daConta}
            origem="Já estava na sua conta"
            aoEscolher={() => pergunta.responder(pergunta.daConta.id)}
          />
        </div>
      )}
    </CaixaDeDialogo>
  );
}

function OpcaoDeViagem({
  viagem,
  origem,
  aoEscolher,
  focoInicial = false,
}: {
  viagem: Viagem;
  origem: string;
  aoEscolher: () => void;
  focoInicial?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={aoEscolher}
      data-foco-inicial={focoInicial || undefined}
      className="grid gap-0.5 rounded-cartao border-[1.5px] border-borda bg-cartao px-4 py-3 text-left transition hover:border-mar hover:bg-branco"
    >
      <span className="font-bold">{viagem.nome_destino}</span>
      <span className="text-menor">{periodoDaViagem(viagem.data_inicio, viagem.data_fim)}</span>
      <span className="text-menor text-texto-suave">{origem}</span>
    </button>
  );
}
