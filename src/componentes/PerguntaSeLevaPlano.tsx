"use client";

import { useSyncExternalStore } from "react";
import { periodoDaViagem } from "@/dominio/datas";
import { assinarPerguntaSeLeva, perguntaSeLevaAberta } from "@/repositorio/migracao/pergunta-se-leva";
import { sair } from "@/servidor/acoes/conta";
import { Botao } from "./Botao";
import { CaixaDeDialogo } from "./CaixaDeDialogo";
import { TextoDoSair } from "./TextoDoSair";

/**
 * "Levar o plano deste navegador para a sua conta?": aparece depois de entrar, quando há plano
 * feito sem conta neste navegador (decidido pelo Lucas em 14/12/2026). Mostra o e-mail da conta,
 * porque entrar por um link de e-mail abre a conta dona do link, que pode não ser a da pessoa.
 * "Agora não", Esc ou um clique fora deixam o plano aqui, como estava; o aviso embaixo da navbar
 * oferece levar depois. A tela por trás espera a resposta para abrir.
 */
export function PerguntaSeLevaPlano({ emailDaConta }: { emailDaConta: string }) {
  const pergunta = useSyncExternalStore(assinarPerguntaSeLeva, perguntaSeLevaAberta, () => null);

  return (
    <CaixaDeDialogo
      aberta={pergunta !== null}
      aoFechar={() => pergunta?.responder(false)}
      idDoTitulo="titulo-levar-plano"
      idDaDescricao="texto-levar-plano"
    >
      {pergunta && (
        <div className="grid gap-4 p-6">
          <div className="grid gap-2">
            <h2 id="titulo-levar-plano" className="text-titulo-cartao">
              Levar o plano deste navegador para a sua conta?
            </h2>
            <p id="texto-levar-plano" className="text-texto-suave">
              Você entrou como <strong className="text-texto">{emailDaConta}</strong>. O plano feito aqui sem conta
              vai para essa conta e sai deste navegador.
            </p>
          </div>
          <ul className="grid gap-2">
            {pergunta.viagens.map((viagem) => (
              <li key={viagem.id} className="grid gap-0.5 rounded-cartao border border-borda bg-cartao px-4 py-3">
                <span className="font-bold">{viagem.nome_destino}</span>
                <span className="text-menor">{periodoDaViagem(viagem.data_inicio, viagem.data_fim)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Botao onClick={() => pergunta.responder(true)} data-foco-inicial>
              Levar para a conta
            </Botao>
            <Botao variante="secundario" onClick={() => pergunta.responder(false)}>
              Agora não
            </Botao>
          </div>
          <form action={sair} className="flex flex-wrap items-center gap-x-1 text-menor text-texto-suave">
            Não é a sua conta?
            <Botao type="submit" variante="texto" compacto>
              <TextoDoSair>Sair</TextoDoSair>
            </Botao>
          </form>
        </div>
      )}
    </CaixaDeDialogo>
  );
}
