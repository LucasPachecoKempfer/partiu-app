import Image from "next/image";
import { Botao } from "@/componentes/Botao";
import { Etiqueta } from "@/componentes/Etiqueta";
import { ondeRemarcar, quandoEstava, type Remarcacao } from "@/dominio/cronograma";
import { cartaoFicouParaTras, diaCorrente } from "@/dominio/ficou-para-tras";
import { contagemDasFerias } from "@/dominio/semana";
import { listaSeDerTempo } from "@/dominio/se-der-tempo";
import { ROTULO_TURNO, TURNO_NA_FRASE } from "@/dominio/tipos";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
// Foto provisória (a praia do protótipo) até o catálogo de Destinos trazer uma por destino (etapa 4).
import fotoProvisoria from "@/imagens/praia-provisoria.jpg";

const ESTILO_TITULO_DO_CARTAO = "font-sans text-[18px] font-bold tracking-normal";

/** Coluna da direita: o destino, o que ficou para trás e o que entra se der tempo. */
export function ColunaLateral({
  plano,
  hoje,
  agora,
  aoRemarcar,
}: {
  plano: PlanoCarregado;
  hoje: string;
  agora: Date;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => void;
}) {
  const { viagem, atividades } = plano;
  return (
    <aside aria-label="Resumo das férias" className="flex flex-col gap-4">
      <CartaoDestino nome={viagem.nome_destino} contagem={contagemDasFerias(viagem, hoje)} />
      <CartaoFicouParaTras plano={plano} agora={agora} aoRemarcar={aoRemarcar} />
      <CartaoSeDerTempo atividades={listaSeDerTempo(atividades)} />
    </aside>
  );
}

function CartaoDestino({ nome, contagem }: { nome: string; contagem: string }) {
  return (
    <section className="relative h-[240px] overflow-hidden rounded-[24px] text-branco">
      {/* Em tela grande a página cresce até 1,25x (globals.css), e o cartão junto. */}
      <Image
        src={fotoProvisoria}
        alt=""
        fill
        sizes="(min-width: 1680px) 475px, 380px"
        placeholder="blur"
        className="object-cover"
      />
      {/* Véu escuro embaixo para o texto branco ler bem sobre qualquer foto. */}
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-transparent from-35% to-texto/70" />
      <div className="absolute inset-x-6 bottom-[18px]">
        <h2 className="text-titulo-secao text-branco">{nome}</h2>
        <p className="text-corpo text-mar-claro">{contagem}</p>
      </div>
    </section>
  );
}

function CartaoFicouParaTras({
  plano,
  agora,
  aoRemarcar,
}: {
  plano: PlanoCarregado;
  agora: Date;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => void;
}) {
  const atrasadas = cartaoFicouParaTras(plano.atividades, plano.viagem, agora);
  // Vazio, o cartão fica no lugar com um texto calmo; o coral é só para quando há algo pendente.
  if (atrasadas.length === 0) {
    return (
      <section className="grid gap-2.5 rounded-[22px] border border-borda bg-cartao px-[22px] py-5">
        <h2 className={ESTILO_TITULO_DO_CARTAO}>Ficou para trás</h2>
        <p className="text-menor text-texto-suave">
          Nada pendente. O que passar do dia sem ser marcado como feito aparece aqui.
        </p>
      </section>
    );
  }

  // O dia da regra das 4h, o mesmo que decide o que ficou para trás: à 1h da manhã
  // "ontem" e "amanhã" ainda contam a partir do dia que acabou de terminar.
  const hoje = diaCorrente(agora, plano.viagem.fuso);

  return (
    <section className="grid gap-3 rounded-[22px] bg-coral-claro px-[22px] py-5">
      <h2 className={`${ESTILO_TITULO_DO_CARTAO} text-coral-texto`}>Ficou para trás</h2>
      <ul className="grid gap-4">
        {atrasadas.map((atividade) => {
          const destino = ondeRemarcar(atividade, { ...plano, hoje });
          return (
            <li key={atividade.id} className="grid justify-items-start gap-2.5">
              <p>
                {atividade.titulo}, que estava {atividade.data && quandoEstava(atividade.data, atividade.turno, hoje)}.
              </p>
              <Botao variante="sobreCor" compacto onClick={() => aoRemarcar(atividade, destino)}>
                {textoDoBotao(atividade, destino)}
              </Botao>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "Remarcar para amanhã"; se o turno mudou, diz qual ("Remarcar para amanhã à noite"). */
function textoDoBotao(atividade: Atividade, destino: Remarcacao | null): string {
  if (!destino) return "Mandar para Se der tempo";
  if (destino.turno && destino.turno !== atividade.turno) {
    return `Remarcar para amanhã ${TURNO_NA_FRASE[destino.turno]}`;
  }
  return "Remarcar para amanhã";
}

function CartaoSeDerTempo({ atividades }: { atividades: Atividade[] }) {
  return (
    <section className="grid gap-2.5 rounded-[22px] border border-borda bg-cartao px-[22px] py-5">
      <h2 className={ESTILO_TITULO_DO_CARTAO}>Se der tempo</h2>
      <p className="text-menor text-texto-suave">
        {atividades.length > 0
          ? "Entram quando sobrar um turno livre."
          : "Programas sem dia marcado ficam aqui, esperando um turno livre."}
      </p>
      {atividades.length > 0 && (
        <ul>
          {atividades.map((atividade) => (
            <li
              key={atividade.id}
              className="flex items-center justify-between gap-3 border-t border-borda py-2.5 font-semibold"
            >
              {atividade.titulo}
              {atividade.turno_preferido && <Etiqueta>{ROTULO_TURNO[atividade.turno_preferido]}</Etiqueta>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
