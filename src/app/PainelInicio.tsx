"use client";

import { BotaoLink } from "@/componentes/Botao";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { GradeComLateral } from "@/componentes/GradeComLateral";
import { SemFerias } from "@/componentes/SemFerias";
import type { Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso } from "@/dominio/datas";
import { emQueDiaDasFerias, saudacao } from "@/dominio/inicio";
import { diaInicial, tituloDoDia } from "@/dominio/semana";
import { turnoDeAgora } from "@/dominio/turnos";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { ColunaLateral } from "./cronograma/ColunaLateral";
import { PainelAssistente } from "./PainelAssistente";
import { TurnosDoDia } from "./TurnosDoDia";

/** Abre o plano salvo e mostra o dia de hoje, ou o convite para planejar. */
export function PainelInicio() {
  const agora = useAgora();
  const { estado, erroAoSalvar, marcarFeita, remarcar } = useCronograma(agora);

  if (estado.situacao === "carregando") return null;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano />;
  if (estado.situacao === "sem_viagem") return <SemFerias />;
  return (
    <Inicio
      plano={estado}
      agora={agora}
      erroAoSalvar={erroAoSalvar}
      aoMarcarFeita={marcarFeita}
      aoRemarcar={remarcar}
    />
  );
}

/**
 * O Início (prancha 03): a saudação, os três turnos do dia com o de agora em destaque, o lugar
 * do Assistente (desligado até a etapa 3) e, na lateral, o destino, o Ficou para trás e o Se der
 * tempo, como no cronograma. As Sugestões para você do protótipo também chegam com o assistente.
 */
function Inicio({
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
  // Antes das férias, mostra o primeiro dia; depois, o último.
  const diaMostrado = diaInicial(viagem, hoje);
  const ehHoje = diaMostrado === hoje;

  return (
    <GradeComLateral>
      <div className="grid content-start gap-6">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-titulo-pagina">{saudacao(agora, viagem.fuso)}</h1>
            <p className="mt-1 text-corpo text-texto-suave">
              {viagem.nome_destino}. {emQueDiaDasFerias(viagem, hoje)}
            </p>
          </div>
          {/* -mx-2 tira o espaço dos lados dos botões de texto, para alinharem com a margem. */}
          <nav aria-label="Atalhos" className="-mx-2 flex gap-2">
            <BotaoLink href="/ferias" variante="texto" compacto>
              Editar férias
            </BotaoLink>
            <BotaoLink href="/cronograma" variante="texto" compacto>
              Ver a semana
            </BotaoLink>
          </nav>
        </header>

        {erroAoSalvar && (
          <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
            {erroAoSalvar}
          </p>
        )}

        <section aria-labelledby="titulo-dos-turnos" className="grid gap-3">
          {/* Hoje, o título é só para o leitor de tela: os cartões já dizem que é agora. */}
          <h2 id="titulo-dos-turnos" className={ehHoje ? "sr-only" : "text-titulo-cartao"}>
            {ehHoje ? "Hoje" : tituloDoDia(diaMostrado, hoje)}
            {!ehHoje && (
              <span className="ml-2 font-sans text-corpo font-medium tracking-normal text-texto-suave">
                {hoje < viagem.data_inicio ? "o primeiro dia das férias" : "o último dia das férias"}
              </span>
            )}
          </h2>
          <TurnosDoDia
            data={diaMostrado}
            atividades={atividades}
            bloqueados={bloqueados}
            turnoEmAndamento={ehHoje ? turnoDeAgora(agora, viagem.fuso) : null}
            aoMarcarFeita={aoMarcarFeita}
          />
        </section>

        <PainelAssistente />
      </div>

      <ColunaLateral plano={plano} hoje={hoje} agora={agora} aoRemarcar={aoRemarcar} />
    </GradeComLateral>
  );
}
