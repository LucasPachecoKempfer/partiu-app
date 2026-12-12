"use client";

import { useEffect, useRef, useState } from "react";
import { Botao } from "@/componentes/Botao";
import { ESTILO_TITULO_PERGUNTA } from "@/componentes/Formulario";
import { Icone } from "@/componentes/Icone";
import { dataComDiaDaSemana, dataCurta, diasEntre } from "@/dominio/datas";
import { novoId } from "@/dominio/ids";
import { datasSaoValidas } from "@/dominio/periodo";
import { ROTULO_TURNO, TURNO_NA_FRASE, TURNOS, type Turno } from "@/dominio/tipos";
import { porDataETurno } from "@/dominio/turnos";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";

const ESTILO_SELECAO = "h-11 rounded-[12px] border-[1.5px] border-borda bg-cartao px-3";
const ID_SELETOR = "escolher-turno-ocupado";

/**
 * "Algum turno já ocupado?": turnos que o Partiu não deve encher (a ceia, um compromisso).
 * O encaixe trata esses turnos como cheios.
 */
export function TurnosOcupados({
  viagemId,
  inicio,
  fim,
  bloqueios,
  aoMarcar,
  aoLiberar,
}: {
  viagemId: string;
  inicio: string;
  fim: string;
  /** Só os que estão dentro das datas atuais. */
  bloqueios: TurnoBloqueadoEntrada[];
  aoMarcar: (bloqueio: TurnoBloqueadoEntrada) => void;
  aoLiberar: (id: string) => void;
}) {
  const [escolhendo, setEscolhendo] = useState(false);
  const botaoMarcar = useRef<HTMLButtonElement>(null);
  const temDatas = datasSaoValidas(inicio, fim);

  // Os controles que somem (Marcar, Cancelar, o x do chip) devolvem o foco a este botão,
  // para quem usa teclado não voltar para o topo da página.
  function fecharSeletor() {
    setEscolhendo(false);
    botaoMarcar.current?.focus();
  }

  function marcar(data: string, turno: Turno) {
    const jaMarcado = bloqueios.some(
      (bloqueio) => bloqueio.data === data && bloqueio.turno === turno,
    );
    if (!jaMarcado) aoMarcar({ id: novoId(), viagem_id: viagemId, data, turno });
    fecharSeletor();
  }

  function liberar(id: string) {
    aoLiberar(id);
    botaoMarcar.current?.focus();
  }

  return (
    <fieldset>
      <legend className={ESTILO_TITULO_PERGUNTA}>Algum turno já ocupado?</legend>

      <div className="flex flex-wrap items-center gap-2">
        {[...bloqueios].sort(porDataETurno).map((bloqueio) => (
          <ChipTurnoOcupado
            key={bloqueio.id}
            bloqueio={bloqueio}
            aoLiberar={() => liberar(bloqueio.id)}
          />
        ))}

        <Botao
          ref={botaoMarcar}
          variante="texto"
          onClick={() => (escolhendo ? fecharSeletor() : setEscolhendo(true))}
          disabled={!temDatas}
          aria-expanded={escolhendo}
          aria-controls={escolhendo ? ID_SELETOR : undefined}
          compacto
        >
          <Icone nome="mais" tamanho={18} />
          Marcar turno ocupado
        </Botao>
      </div>

      {!temDatas && <p className="mt-1 text-menor text-texto-suave">Escolha as datas primeiro.</p>}

      {escolhendo && temDatas && (
        <EscolherTurno
          // Datas novas, lista de dias nova: o seletor recomeça no primeiro dia,
          // senão o dia escolhido antes pode não existir na lista nova.
          key={`${inicio} ${fim}`}
          dias={diasEntre(inicio, fim)}
          aoMarcar={marcar}
          aoCancelar={fecharSeletor}
        />
      )}
    </fieldset>
  );
}

function ChipTurnoOcupado({
  bloqueio,
  aoLiberar,
}: {
  bloqueio: TurnoBloqueadoEntrada;
  aoLiberar: () => void;
}) {
  const rotulo = `${dataCurta(bloqueio.data)}, ${TURNO_NA_FRASE[bloqueio.turno]}`;
  return (
    <span className="inline-flex h-[34px] items-center gap-1.5 rounded-full bg-chip pl-3.5 pr-1.5 text-menor font-semibold">
      {rotulo}
      <button
        type="button"
        onClick={aoLiberar}
        aria-label={`Liberar ${rotulo}`}
        className="inline-flex size-6 items-center justify-center rounded-full hover:bg-borda"
      >
        <Icone nome="x" tamanho={14} />
      </button>
    </span>
  );
}

/** Escolhe o dia e o turno antes de marcar. Abre com o foco no dia. */
function EscolherTurno({
  dias,
  aoMarcar,
  aoCancelar,
}: {
  dias: string[];
  aoMarcar: (data: string, turno: Turno) => void;
  aoCancelar: () => void;
}) {
  const [data, setData] = useState(dias[0]);
  const [turno, setTurno] = useState<Turno>("manha");
  const seletorDeDia = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    seletorDeDia.current?.focus();
  }, []);

  return (
    <div id={ID_SELETOR} className="mt-3 flex flex-wrap items-center gap-2">
      <select
        ref={seletorDeDia}
        aria-label="Dia"
        value={data}
        onChange={(evento) => setData(evento.target.value)}
        className={ESTILO_SELECAO}
      >
        {dias.map((dia) => (
          <option key={dia} value={dia}>
            {dataComDiaDaSemana(dia)}
          </option>
        ))}
      </select>
      <select
        aria-label="Turno"
        value={turno}
        onChange={(evento) => setTurno(evento.target.value as Turno)}
        className={ESTILO_SELECAO}
      >
        {TURNOS.map((opcao) => (
          <option key={opcao} value={opcao}>
            {ROTULO_TURNO[opcao]}
          </option>
        ))}
      </select>
      <Botao variante="secundario" onClick={() => aoMarcar(data, turno)} compacto>
        Marcar
      </Botao>
      <Botao variante="texto" onClick={aoCancelar} compacto>
        Cancelar
      </Botao>
    </div>
  );
}
