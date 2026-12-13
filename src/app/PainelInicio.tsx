"use client";

import { useCallback, useState } from "react";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { BotaoLink } from "@/componentes/Botao";
import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { GradeComLateral } from "@/componentes/GradeComLateral";
import { SemFerias } from "@/componentes/SemFerias";
import type { Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso } from "@/dominio/datas";
import { emQueDiaDasFerias, saudacao } from "@/dominio/inicio";
import { fraseDoLugar } from "@/dominio/lugar-da-atividade";
import { diaInicial, tituloDoDia } from "@/dominio/semana";
import { sugestoesDoPlano, type Sugestao } from "@/dominio/sugestoes";
import { turnoDeAgora } from "@/dominio/turnos";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { PainelAssistente } from "./PainelAssistente";
import { SugestoesParaVoce } from "./SugestoesParaVoce";
import { TurnosDoDia } from "./TurnosDoDia";

/** Abre o plano salvo e mostra o dia de hoje, ou o convite para planejar. */
export function PainelInicio() {
  const agora = useAgora();
  const { estado, erroAoSalvar, marcarFeita, remarcar, voltarComoEstava } = useCronograma(agora);

  if (estado.situacao === "carregando") return <Carregando />;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano motivo={estado.motivo} />;
  if (estado.situacao === "sem_viagem") return <SemFerias />;
  return (
    <Inicio
      plano={estado}
      agora={agora}
      erroAoSalvar={erroAoSalvar}
      aoMarcarFeita={marcarFeita}
      aoRemarcar={remarcar}
      aoVoltarComoEstava={voltarComoEstava}
    />
  );
}

/** O aviso com Desfazer depois de aceitar uma sugestão. Guarda a versão de antes, para voltar a ela. */
type SugestaoAceita = { anterior: Atividade; mensagem: string };

/**
 * O Início (prancha 03): a saudação, os três turnos do dia com o de agora em destaque, o
 * Assistente (desligado até a etapa 3) e, na lateral, as Sugestões para você, que por enquanto
 * vêm do Ficou para trás e do Se der tempo (src/dominio/sugestoes.ts).
 */
function Inicio({
  plano,
  agora,
  erroAoSalvar,
  aoMarcarFeita,
  aoRemarcar,
  aoVoltarComoEstava,
}: {
  plano: PlanoCarregado;
  agora: Date;
  erroAoSalvar: string | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => Promise<Atividade | null>;
  aoVoltarComoEstava: (anterior: Atividade) => void;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  // Antes das férias, mostra o primeiro dia; depois, o último.
  const diaMostrado = diaInicial(viagem, hoje);
  const ehHoje = diaMostrado === hoje;

  // As sugestões dispensadas com "Agora não", pelo id da atividade, até recarregar a página.
  const [dispensadas, setDispensadas] = useState<ReadonlySet<string>>(() => new Set());
  const [aviso, setAviso] = useState<SugestaoAceita | null>(null);
  const esconderAviso = useCallback(() => setAviso(null), []);
  const sugestoes = sugestoesDoPlano({ viagem, atividades, bloqueados, agora }, dispensadas);

  async function adicionar({ atividade, lugar }: Sugestao<Atividade>) {
    setAviso(null);
    const salva = await aoRemarcar(atividade, lugar);
    if (!salva) return; // o erro já aparece na tela
    setAviso({ anterior: atividade, mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugar)}.` });
  }

  function dispensar({ atividade }: Sugestao<Atividade>) {
    setDispensadas((anteriores) => new Set(anteriores).add(atividade.id));
  }

  function desfazer({ anterior }: SugestaoAceita) {
    setAviso(null);
    aoVoltarComoEstava(anterior);
  }

  return (
    <GradeComLateral colunas="inicio" ocupaAAltura>
      <div className="flex flex-col gap-5">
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

      <SugestoesParaVoce sugestoes={sugestoes} aoAdicionar={adicionar} aoDispensar={dispensar} />

      {aviso && (
        <AvisoDesfazer
          key={aviso.anterior.id}
          mensagem={aviso.mensagem}
          aoDesfazer={() => desfazer(aviso)}
          aoSumir={esconderAviso}
        />
      )}
    </GradeComLateral>
  );
}
