"use client";

import { useState } from "react";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { SemFerias } from "@/componentes/SemFerias";
import type { Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso, intervaloDeDatas } from "@/dominio/datas";
import { diaInicial } from "@/dominio/semana";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { ColunaLateral } from "./ColunaLateral";
import { DiaEscolhido } from "./DiaEscolhido";
import { TiraDaSemana } from "./TiraDaSemana";

/** Abre o plano salvo e mostra o cronograma, ou o convite para planejar. */
export function PainelCronograma() {
  const agora = useAgora();
  const { estado, erroAoSalvar, marcarFeita, remarcar } = useCronograma(agora);

  if (estado.situacao === "carregando") return null;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano />;
  if (estado.situacao === "sem_viagem") return <SemFerias />;
  return (
    <Cronograma
      plano={estado}
      agora={agora}
      erroAoSalvar={erroAoSalvar}
      aoMarcarFeita={marcarFeita}
      aoRemarcar={remarcar}
    />
  );
}

function Cronograma({
  plano,
  agora,
  erroAoSalvar,
  aoMarcarFeita,
  aoRemarcar,
}: {
  plano: PlanoCarregado;
  agora: Date;
  erroAoSalvar: string | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => void;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  const [diaEscolhido, setDiaEscolhido] = useState(() => diaInicial(viagem, hoje));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-11">
      <div>
        <header className="mb-[26px]">
          <h1 className="text-titulo-pagina">Cronograma</h1>
          <p className="mt-1 text-corpo text-texto-suave">
            {viagem.nome_destino}, de {intervaloDeDatas(viagem.data_inicio, viagem.data_fim)}
          </p>
        </header>

        <TiraDaSemana viagem={viagem} hoje={hoje} diaEscolhido={diaEscolhido} aoEscolher={setDiaEscolhido} />

        {erroAoSalvar && (
          <p role="alert" className="mt-6 rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
            {erroAoSalvar}
          </p>
        )}

        <DiaEscolhido
          data={diaEscolhido}
          hoje={hoje}
          agora={agora}
          viagem={viagem}
          atividades={atividades}
          bloqueados={bloqueados}
          aoMarcarFeita={aoMarcarFeita}
        />
      </div>

      <ColunaLateral plano={plano} hoje={hoje} agora={agora} aoRemarcar={aoRemarcar} />
    </div>
  );
}
