import { Etiqueta } from "@/componentes/Etiqueta";
import { Icone } from "@/componentes/Icone";
import { atividadesDoDia } from "@/dominio/cronograma";
import { turnoFeito } from "@/dominio/inicio";
import { ROTULO_TURNO, TURNOS, type Turno } from "@/dominio/tipos";
import { horarioCurto } from "@/dominio/turnos";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";

type AoMarcarFeita = (atividade: Atividade, feita: boolean) => void;

/**
 * Os três cartões de turno do Início (prancha 03): o que tem em cada turno, o de agora em
 * destaque (fundo mar) e o "Feito" quando tudo do turno foi feito.
 */
export function TurnosDoDia({
  data,
  atividades,
  bloqueados,
  turnoEmAndamento,
  aoMarcarFeita,
}: {
  data: string;
  atividades: Atividade[];
  bloqueados: TurnoBloqueado[];
  /** O turno de agora, só quando o dia mostrado é hoje. */
  turnoEmAndamento: Turno | null;
  aoMarcarFeita: AoMarcarFeita;
}) {
  const dia = atividadesDoDia(atividades, data);
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {TURNOS.map((turno) => (
        <li key={turno} className="grid">
          <CartaoDoTurno
            turno={turno}
            // A atividade de dia todo ocupa os três turnos, então aparece em cada um.
            atividades={[...dia.diaTodo, ...dia.porTurno[turno]]}
            bloqueio={bloqueados.find((bloqueio) => bloqueio.data === data && bloqueio.turno === turno)}
            agora={turno === turnoEmAndamento}
            aoMarcarFeita={aoMarcarFeita}
          />
        </li>
      ))}
    </ul>
  );
}

function CartaoDoTurno({
  turno,
  atividades,
  bloqueio,
  agora,
  aoMarcarFeita,
}: {
  turno: Turno;
  atividades: Atividade[];
  bloqueio: TurnoBloqueado | undefined;
  agora: boolean;
  aoMarcarFeita: AoMarcarFeita;
}) {
  const feito = turnoFeito(atividades);
  return (
    <section
      aria-label={agora ? `${ROTULO_TURNO[turno]}, agora` : ROTULO_TURNO[turno]}
      aria-current={agora ? "time" : undefined}
      className={`flex flex-col gap-2 rounded-[22px] border-[1.5px] px-[18px] pb-[18px] pt-3.5 ${
        agora ? "border-mar bg-mar text-branco" : "border-borda bg-cartao text-texto"
      }`}
    >
      <header className="flex min-h-[34px] items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-sans text-corpo font-semibold tracking-normal">
          <Icone nome={turno} tamanho={18} />
          {ROTULO_TURNO[turno]}
        </h3>
        {feito ? (
          <span className={`flex items-center gap-1 text-menor font-semibold ${agora ? "text-branco" : "text-mar"}`}>
            <Icone nome="ok" tamanho={16} />
            Feito
          </span>
        ) : (
          agora && <Etiqueta tipo="agoraSobreMar">Agora</Etiqueta>
        )}
      </header>

      {bloqueio && <TurnoOcupado motivo={bloqueio.motivo} agora={agora} />}
      {atividades.length > 0 && (
        <ul className="grid gap-3">
          {atividades.map((atividade) => (
            <li key={atividade.id}>
              <AtividadeDoTurno atividade={atividade} agora={agora} aoMarcarFeita={aoMarcarFeita} />
            </li>
          ))}
        </ul>
      )}
      {!bloqueio && atividades.length === 0 && (
        <p className={agora ? "text-mar-claro" : "text-texto-suave"}>Nada marcado.</p>
      )}
    </section>
  );
}

function TurnoOcupado({ motivo, agora }: { motivo: string | null | undefined; agora: boolean }) {
  return (
    <p className={agora ? "text-mar-claro" : "text-texto-suave"}>
      <span className="font-semibold">Turno ocupado</span>
      {motivo && <span>: {motivo}</span>}
    </p>
  );
}

// O círculo de feita no cartão claro e no cartão do turno de agora (fundo mar).
const ESTILO_DO_CIRCULO = {
  sobreCartao: { feita: "border-mar bg-mar text-branco", aFazer: "border-borda hover:border-mar" },
  sobreMar: { feita: "border-branco bg-branco text-mar", aFazer: "border-branco/55 hover:border-branco" },
};

/** Título, "15h, ingresso já comprado" e o círculo de feita, como no cartão do cronograma. */
function AtividadeDoTurno({
  atividade,
  agora,
  aoMarcarFeita,
}: {
  atividade: Atividade;
  agora: boolean;
  aoMarcarFeita: AoMarcarFeita;
}) {
  const feita = atividade.estado === "feita";
  const corSuave = agora ? "text-mar-claro" : "text-texto-suave";
  const detalhe =
    atividade.duracao === "dia_todo"
      ? "O dia todo"
      : [atividade.horario && horarioCurto(atividade.horario), atividade.local].filter(Boolean).join(", ");

  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className={`text-titulo-cartao font-bold leading-tight ${feita ? `line-through ${corSuave}` : ""}`}>
          {atividade.titulo}
        </p>
        {detalhe && <p className={`mt-1 text-menor ${corSuave}`}>{detalhe}</p>}
      </div>
      <button
        type="button"
        onClick={() => aoMarcarFeita(atividade, !feita)}
        aria-pressed={feita}
        aria-label={`Feita: ${atividade.titulo}`}
        className={`grid size-8 shrink-0 place-items-center rounded-full border-2 transition ${
          ESTILO_DO_CIRCULO[agora ? "sobreMar" : "sobreCartao"][feita ? "feita" : "aFazer"]
        }`}
      >
        {feita && <Icone nome="ok" tamanho={16} />}
      </button>
    </div>
  );
}
