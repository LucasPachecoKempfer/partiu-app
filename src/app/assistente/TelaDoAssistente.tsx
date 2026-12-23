"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { ErroNoAlto } from "@/componentes/ErroNoAlto";
import { Icone } from "@/componentes/Icone";
import { SeletorTamanhoTexto } from "@/componentes/SeletorTamanhoTexto";
import { SemFerias } from "@/componentes/SemFerias";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import { useErroMaisNovo } from "@/ganchos/useErroMaisNovo";
import { chaveDoAviso } from "../aviso-com-desfazer";
import { useGravacoesComDesfazer } from "../useGravacoesComDesfazer";
import { useProgramasDaViagem } from "../useProgramasDaViagem";
import { AVISO_DA_IA, CampoDoAssistente, FioDaConversa } from "./ConversaDoAssistente";
import { IdeiasDaSuaIa } from "./IdeiasDaSuaIa";
import { useAssistenteDoPlano } from "./useAssistenteDoPlano";
import type { Conversa, PerguntarAIa } from "./useConversa";
import { usePerguntarAIa } from "./usePerguntarAIa";

/** A nota do rodapé da prancha 04. */
const SO_SUGERE = "O assistente só sugere. Nada entra no cronograma antes de você tocar em Adicionar.";

/**
 * A tela do Assistente (prancha 04): a mesma conversa do painel do Início, com a barra própria
 * (Voltar ao início, título, Nova conversa e Aa) e a conversa numa coluna de 840 px. A barra
 * fica em cima e o campo embaixo; só a conversa rola, então a tela cabe na altura da janela.
 */
export function TelaDoAssistente({ destinos, iaNoServidor }: { destinos: ResumoDoDestino[]; iaNoServidor: boolean }) {
  const agora = useAgora();
  const cronograma = useCronograma(agora);
  const perguntarAIa = usePerguntarAIa(iaNoServidor);
  const { estado } = cronograma;

  if (estado.situacao !== "pronto") {
    return (
      <Moldura conversa={null}>
        <div className="largura-da-pagina flex flex-1 flex-col pb-10">
          {estado.situacao === "carregando" && <Carregando />}
          {estado.situacao === "erro" && <ErroAoAbrirPlano motivo={estado.motivo} />}
          {estado.situacao === "sem_viagem" && <SemFerias />}
        </div>
      </Moldura>
    );
  }
  return (
    <ConversaNaTela plano={estado} agora={agora} destinos={destinos} perguntarAIa={perguntarAIa} cronograma={cronograma} />
  );
}

function ConversaNaTela({
  plano,
  agora,
  destinos,
  perguntarAIa,
  cronograma,
}: {
  plano: PlanoCarregado;
  agora: Date;
  destinos: ResumoDoDestino[];
  perguntarAIa: PerguntarAIa | null;
  cronograma: ReturnType<typeof useCronograma>;
}) {
  const programasDaViagem = useProgramasDaViagem(plano.viagem, destinos);
  const gravacoes = useGravacoesComDesfazer(plano, {
    aoAdicionar: cronograma.adicionar,
    aoVoltarComoEstava: cronograma.voltarComoEstava,
    aoDesfazerAdicionar: cronograma.desfazerAdicionar,
    aoDesbloquearTurno: cronograma.desbloquearTurno,
  });
  const { aviso } = gravacoes;
  const { conversa, acoesDasOpcoes } = useAssistenteDoPlano({
    plano,
    agora,
    programasDaViagem,
    comeco: "abertura",
    perguntarAIa,
    gravacoes: {
      adicionarPrograma: gravacoes.adicionarPrograma,
      trocar: cronograma.trocar,
      remarcar: cronograma.remarcar,
      bloquearTurno: cronograma.bloquearTurno,
    },
    mostrarAviso: gravacoes.mostrarAviso,
    mostrarErro: gravacoes.mostrarErro,
    limparAvisos: gravacoes.limpar,
    umaGravacaoPorVez: gravacoes.umaGravacaoPorVez,
    gravando: gravacoes.gravando,
  });
  const erro = useErroMaisNovo(gravacoes.falha, cronograma.falhaAoSalvar);

  return (
    <Moldura conversa={conversa}>
      {erro && (
        <div className="mx-auto w-full max-w-[840px] px-5 pt-4 sm:px-8 sm:pt-6 lg:px-0">
          <ErroNoAlto mensagem={erro} />
        </div>
      )}
      <FioDaConversa
        conversa={conversa}
        atividades={plano.atividades}
        dispensados={programasDaViagem.dispensados}
        {...acoesDasOpcoes}
        className="min-h-[240px] flex-[1_1_0px] px-5 py-6 sm:px-8 sm:py-8"
        larguraDaColuna="max-w-[840px]"
      />
      <footer className="px-5 pb-5 pt-2 sm:px-8 sm:pb-6">
        <div className="mx-auto max-w-[840px]">
          <CampoDoAssistente conversa={conversa} />
          {/* div e não p: a gaveta do IdeiasDaSuaIa é um <dialog>, que não pode ficar dentro de um p. */}
          <div className="mt-3 text-center text-menor text-texto-suave">
            {SO_SUGERE}
            {conversa.iaLigada && ` ${AVISO_DA_IA}`}{" "}
            <IdeiasDaSuaIa
              plano={plano}
              agora={agora}
              aoAdicionar={cronograma.adicionar}
              aoDesfazerAdicionar={cronograma.desfazerAdicionar}
              umaGravacaoPorVez={gravacoes.umaGravacaoPorVez}
              gravando={gravacoes.gravando}
            />
          </div>
        </div>
      </footer>

      {aviso && (
        <AvisoDesfazer
          key={chaveDoAviso(aviso)}
          mensagem={aviso.mensagem}
          aoDesfazer={() => gravacoes.desfazer(aviso)}
          desfazerApagado={gravacoes.gravando}
          aoSumir={gravacoes.esconderAviso}
        />
      )}
    </Moldura>
  );
}

/**
 * A barra da prancha 04 em cima e o conteúdo embaixo, esticado até o fim da janela (o body é
 * flex em coluna). Sem o plano aberto ainda, a barra fica sem o Nova conversa.
 */
function Moldura({ conversa, children }: { conversa: Conversa | null; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-cartao">
      <header className="border-b border-borda">
        {/*
          Três colunas (1fr auto 1fr), como na navbar: o título fica no centro da página. No
          celular, a volta é só a seta e o título fica sem o ícone, para a barra caber em 360 px
          mesmo com o texto em 130% (botão Aa). A seta ganha a área de toque de 44 px, e o -ml-3
          a devolve para a margem da página.
        */}
        <div className="largura-da-pagina grid h-[68px] grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 md:h-[76px]">
          <Link
            href="/"
            aria-label="Voltar ao início"
            className="-ml-3 grid size-11 place-items-center justify-self-start font-semibold text-mar hover:underline sm:ml-0 sm:inline-flex sm:size-auto sm:items-center sm:gap-1.5"
          >
            <Icone nome="voltar" tamanho={18} />
            <span className="hidden sm:inline">Voltar ao início</span>
          </Link>
          <h1 className="flex items-center gap-2.5 text-titulo-cartao">
            <Icone nome="brilho" tamanho={22} className="hidden text-mar sm:block" />
            Assistente
          </h1>
          <div className="flex items-center gap-1 justify-self-end sm:gap-3">
            {conversa && <NovaConversa conversa={conversa} />}
            <SeletorTamanhoTexto />
          </div>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}

/** "Nova conversa" por extenso; no celular, só o ícone, para a barra caber numa linha. */
function NovaConversa({ conversa }: { conversa: Conversa }) {
  return (
    <>
      <span className="hidden sm:block">
        <Botao variante="texto" compacto onClick={conversa.novaConversa} disabled={conversa.ocupado}>
          Nova conversa
        </Botao>
      </span>
      <span className="sm:hidden">
        <BotaoIcone icone="de_novo" rotulo="Nova conversa" onClick={conversa.novaConversa} disabled={conversa.ocupado} />
      </span>
    </>
  );
}
