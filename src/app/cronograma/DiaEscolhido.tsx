import type { ReactNode } from "react";
import { Etiqueta } from "@/componentes/Etiqueta";
import { Icone, type NomeIcone } from "@/componentes/Icone";
import { atividadesDoDia, progressoDoDia } from "@/dominio/cronograma";
import type { AvisoTurnoLivre } from "@/dominio/se-der-tempo";
import { tituloDoDia } from "@/dominio/semana";
import { ROTULO_TURNO, TURNOS, type Turno } from "@/dominio/tipos";
import { FAIXA_TURNO, turnoDeAgora } from "@/dominio/turnos";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import { CartaoAtividade, CartaoPrevia, CartaoSugestao, type Previa } from "./CartaoAtividade";

type LugarDaSugestao = { data: string; turno: Turno };

/** Os turnos livres de hoje e amanhã com itens do Se der tempo, e o que fazer com eles. */
export type SugestoesDeTurnoLivre = {
  avisos: AvisoTurnoLivre<Atividade>[];
  aoAdicionar: (atividade: Atividade, lugar: LugarDaSugestao) => void;
  aoDispensar: (atividade: Atividade, lugar: LugarDaSugestao) => void;
};

/** "Hoje, quarta-feira", o progresso do dia e as atividades de Manhã, Tarde e Noite. */
export function DiaEscolhido({
  data,
  hoje,
  agora,
  viagem,
  atividades,
  bloqueados,
  previa,
  sugestoes,
  aoMarcarFeita,
  aoApagar,
}: {
  data: string;
  hoje: string;
  agora: Date;
  viagem: { fuso: string };
  atividades: Atividade[];
  bloqueados: TurnoBloqueado[];
  /** A atividade da gaveta aberta, se ela vai entrar neste dia. */
  previa: Previa | null;
  sugestoes: SugestoesDeTurnoLivre;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoApagar: (atividade: Atividade) => void;
}) {
  const dia = atividadesDoDia(atividades, data);
  const { feitas, total } = progressoDoDia(dia);
  const turnoEmAndamento = data === hoje ? turnoDeAgora(agora, viagem.fuso) : null;
  const previaDoDiaTodo = previa && !previa.turno ? previa : null;
  const ocupadoODiaTodo = dia.diaTodo.length > 0 || previaDoDiaTodo !== null;

  return (
    <section aria-labelledby="titulo-do-dia">
      <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id="titulo-do-dia" className="text-titulo-secao">
          {tituloDoDia(data, hoje)}
        </h2>
        {total > 0 && <Progresso feitas={feitas} total={total} />}
      </div>

      <div className="grid gap-[22px]">
        {ocupadoODiaTodo && (
          <GrupoDoDia icone="cal" titulo="O dia todo">
            {dia.diaTodo.map((atividade) => (
              <li key={atividade.id}>
                <CartaoAtividade
                  atividade={atividade}
                  emAndamento={data === hoje}
                  aoMarcarFeita={aoMarcarFeita}
                  aoApagar={aoApagar}
                />
              </li>
            ))}
            {previaDoDiaTodo && (
              <li>
                <CartaoPrevia previa={previaDoDiaTodo} />
              </li>
            )}
          </GrupoDoDia>
        )}

        {TURNOS.map((turno) => (
          <TurnoDoDia
            key={turno}
            turno={turno}
            atividades={dia.porTurno[turno]}
            previa={previa?.turno === turno ? previa : null}
            bloqueio={bloqueados.find((bloqueio) => bloqueio.data === data && bloqueio.turno === turno)}
            emAndamento={turno === turnoEmAndamento}
            mostrarLivre={!ocupadoODiaTodo}
            sugestao={sugestaoDoTurno(sugestoes, { data, turno })}
            aoMarcarFeita={aoMarcarFeita}
            aoApagar={aoApagar}
          />
        ))}

        {dia.semTurno.length > 0 && (
          <GrupoDoDia icone="cal" titulo="Sem turno">
            {dia.semTurno.map((atividade) => (
              <li key={atividade.id}>
                <CartaoAtividade
                  atividade={atividade}
                  emAndamento={false}
                  aoMarcarFeita={aoMarcarFeita}
                  aoApagar={aoApagar}
                />
              </li>
            ))}
          </GrupoDoDia>
        )}
      </div>
    </section>
  );
}

function TurnoDoDia({
  turno,
  atividades,
  previa,
  bloqueio,
  emAndamento,
  mostrarLivre,
  sugestao,
  aoMarcarFeita,
  aoApagar,
}: {
  turno: Turno;
  atividades: Atividade[];
  previa: Previa | null;
  bloqueio: TurnoBloqueado | undefined;
  emAndamento: boolean;
  /** Num dia com atividade de dia todo, turno vazio não está livre. */
  mostrarLivre: boolean;
  /** Um item do Se der tempo para este turno, que está livre. */
  sugestao: SugestaoDoTurno | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoApagar: (atividade: Atividade) => void;
}) {
  const vazio = atividades.length === 0 && !bloqueio && !previa;
  if (vazio && !mostrarLivre) return null;

  return (
    <GrupoDoDia
      icone={turno}
      titulo={ROTULO_TURNO[turno]}
      faixa={FAIXA_TURNO[turno].texto}
      agora={emAndamento}
    >
      {bloqueio && (
        <li className="rounded-[18px] border border-dashed border-borda px-4 py-4 text-texto-suave sm:px-[22px]">
          <span className="font-semibold">Turno ocupado</span>
          {bloqueio.motivo && <span>: {bloqueio.motivo}</span>}
        </li>
      )}
      {atividades.map((atividade) => (
        <li key={atividade.id}>
          <CartaoAtividade
            atividade={atividade}
            emAndamento={emAndamento}
            aoMarcarFeita={aoMarcarFeita}
            aoApagar={aoApagar}
          />
        </li>
      ))}
      {previa && (
        <li>
          <CartaoPrevia previa={previa} />
        </li>
      )}
      {vazio &&
        (sugestao ? (
          <li>
            <CartaoSugestao {...sugestao} />
          </li>
        ) : (
          <li className="px-1 text-menor text-texto-suave">Nada marcado.</li>
        ))}
    </GrupoDoDia>
  );
}

type SugestaoDoTurno = { atividade: Atividade; aoAdicionar: () => void; aoDispensar: () => void };

/** O primeiro item que quer este turno; com "Agora não", o próximo da fila aparece. */
function sugestaoDoTurno(sugestoes: SugestoesDeTurnoLivre, lugar: LugarDaSugestao): SugestaoDoTurno | null {
  const aviso = sugestoes.avisos.find((cada) => cada.data === lugar.data && cada.turno === lugar.turno);
  const atividade = aviso?.atividades[0];
  if (!atividade) return null;
  return {
    atividade,
    aoAdicionar: () => sugestoes.aoAdicionar(atividade, lugar),
    aoDispensar: () => sugestoes.aoDispensar(atividade, lugar),
  };
}

/** Rótulo do grupo ("Tarde 13h às 18h", com o selo Agora) e a lista embaixo. */
function GrupoDoDia({
  icone,
  titulo,
  faixa,
  agora = false,
  children,
}: {
  icone: NomeIcone;
  titulo: string;
  faixa?: string;
  agora?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={agora ? `${titulo}, agora` : titulo}>
      <h3 className="mb-2 flex min-h-[30px] flex-wrap items-center gap-x-2 font-sans text-corpo font-bold tracking-normal">
        <Icone nome={icone} tamanho={18} className="text-mar" />
        {titulo}
        {faixa && <span className="text-menor font-medium text-texto-suave">{faixa}</span>}
        {agora && (
          <span className="ml-1">
            <Etiqueta tipo="agora">Agora</Etiqueta>
          </span>
        )}
      </h3>
      <ul className="grid gap-2">{children}</ul>
    </section>
  );
}

function Progresso({ feitas, total }: { feitas: number; total: number }) {
  return (
    <div className="flex items-center gap-3 font-semibold text-texto-suave">
      <progress
        value={feitas}
        max={total}
        aria-hidden="true"
        className="h-2 w-[120px] appearance-none overflow-hidden rounded-full bg-mar-claro [&::-moz-progress-bar]:bg-mar [&::-webkit-progress-bar]:bg-mar-claro [&::-webkit-progress-value]:bg-mar"
      />
      <span>
        {feitas} de {total} {total === 1 ? "feita" : "feitas"}
      </span>
    </div>
  );
}
