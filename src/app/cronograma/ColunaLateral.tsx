import Image, { type StaticImageData } from "next/image";
import type { ResumoDoDestino } from "@/catalogo";
import { Botao } from "@/componentes/Botao";
import { BotaoApagar, BotaoRenomear } from "@/componentes/BotoesDaAtividade";
import { Etiqueta } from "@/componentes/Etiqueta";
import { FOTO_DO_TIPO } from "@/componentes/fotos-dos-destinos";
import { ondeRemarcar, quandoEstava, type Remarcacao } from "@/dominio/cronograma";
import { cartaoFicouParaTras, diaCorrente } from "@/dominio/ficou-para-tras";
import { contagemDasFerias } from "@/dominio/semana";
import { listaSeDerTempo } from "@/dominio/se-der-tempo";
import { ROTULO_TURNO, TURNO_NA_FRASE } from "@/dominio/tipos";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";

const ESTILO_TITULO_DO_CARTAO = "font-sans text-[18px] font-bold tracking-normal";

/** Coluna da direita: o destino, o que ficou para trás e o que entra se der tempo. */
export function ColunaLateral({
  plano,
  destinos,
  hoje,
  agora,
  aoRemarcar,
  aoRenomear,
  aoApagar,
}: {
  plano: PlanoCarregado;
  destinos: ResumoDoDestino[];
  hoje: string;
  agora: Date;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => void;
  aoRenomear: (atividade: Atividade) => void;
  aoApagar: (atividade: Atividade) => void;
}) {
  const { viagem, atividades } = plano;
  return (
    // Ao lado do dia, em pilha. Embaixo dele (tablet), a foto na largura toda e os dois cartões
    // lado a lado, para a coluna não ficar comprida.
    <aside aria-label="Resumo das férias" className="grid content-start gap-4 md:grid-cols-2 lg:grid-cols-1">
      <CartaoDestino
        nome={viagem.nome_destino}
        contagem={contagemDasFerias(viagem, hoje)}
        foto={fotoDoDestino(viagem.destino_id, destinos)}
      />
      <CartaoFicouParaTras plano={plano} agora={agora} aoRemarcar={aoRemarcar} />
      <CartaoSeDerTempo atividades={listaSeDerTempo(atividades)} aoRenomear={aoRenomear} aoApagar={aoApagar} />
    </aside>
  );
}

/**
 * A foto do tipo do destino do catálogo. O destino digitado livre (ou que saiu do catálogo) fica
 * com a praia, a foto do protótipo.
 */
function fotoDoDestino(destinoId: string | null | undefined, destinos: ResumoDoDestino[]): StaticImageData {
  const doCatalogo = destinos.find((destino) => destino.id === destinoId);
  return FOTO_DO_TIPO[doCatalogo?.tipo ?? "praia"];
}

function CartaoDestino({ nome, contagem, foto }: { nome: string; contagem: string; foto: StaticImageData }) {
  return (
    // A partir de 1280 px a coluna cresce com a página, e a foto mantém o formato do
    // protótipo (380 x 240) em vez de ficar baixinha.
    <section className="relative h-[240px] overflow-hidden rounded-[24px] text-branco md:col-span-2 lg:col-span-1 xl:h-auto xl:aspect-[380/240]">
      {/* Largura do cartão na tela: a coluna lateral no desktop (até uns 560 px com a página
          mais larga e o zoom de tela grande, globals.css) e a página toda no tablet e no celular. */}
      <Image
        src={foto}
        alt=""
        fill
        sizes="(min-width: 1280px) 560px, (min-width: 1024px) 320px, 100vw"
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
  // Vazio, o cartão continua no lugar e com as cores do protótipo, só com um texto calmo.
  if (atrasadas.length === 0) {
    return (
      <section className="grid content-start gap-2.5 rounded-[22px] bg-coral-claro px-[22px] py-5">
        <h2 className={`${ESTILO_TITULO_DO_CARTAO} text-coral-texto`}>Ficou para trás</h2>
        <p className="text-menor text-texto">
          Nada pendente. O que passar do dia sem ser marcado como feito aparece aqui.
        </p>
      </section>
    );
  }

  // O dia da regra das 4h, o mesmo que decide o que ficou para trás: à 1h da manhã
  // "ontem" e "amanhã" ainda contam a partir do dia que acabou de terminar.
  const hoje = diaCorrente(agora, plano.viagem.fuso);

  return (
    <section className="grid content-start gap-3 rounded-[22px] bg-coral-claro px-[22px] py-5">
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

function CartaoSeDerTempo({
  atividades,
  aoRenomear,
  aoApagar,
}: {
  atividades: Atividade[];
  aoRenomear: (atividade: Atividade) => void;
  aoApagar: (atividade: Atividade) => void;
}) {
  return (
    <section className="grid content-start gap-2.5 rounded-[22px] border border-borda bg-cartao px-[22px] py-5">
      <h2 className={ESTILO_TITULO_DO_CARTAO}>Se der tempo</h2>
      <p className="text-menor text-texto-suave">
        {atividades.length > 0
          ? "Entram quando sobrar um turno livre."
          : "Programas sem dia marcado ficam aqui, esperando um turno livre."}
      </p>
      {atividades.length > 0 && (
        <ul>
          {atividades.map((atividade) => (
            <li key={atividade.id} className="flex items-center gap-2 border-t border-borda py-2.5 font-semibold">
              <span className="min-w-0 flex-1">{atividade.titulo}</span>
              {atividade.turno_preferido && <Etiqueta>{ROTULO_TURNO[atividade.turno_preferido]}</Etiqueta>}
              <div className="flex shrink-0 gap-1">
                <BotaoRenomear titulo={atividade.titulo} aoClicar={() => aoRenomear(atividade)} />
                <BotaoApagar titulo={atividade.titulo} aoClicar={() => aoApagar(atividade)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
