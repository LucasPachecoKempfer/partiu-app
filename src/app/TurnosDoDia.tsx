import { Etiqueta } from "@/componentes/Etiqueta";
import { Icone } from "@/componentes/Icone";
import { atividadesDoDia } from "@/dominio/cronograma";
import { turnoFeito } from "@/dominio/inicio";
import { ROTULO_TURNO, TURNOS, type Turno } from "@/dominio/tipos";
import { horarioCurto } from "@/dominio/turnos";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";

type AoMarcarFeita = (atividade: Atividade, feita: boolean) => void;

/**
 * Os três cartões de turno do Início (prancha 03), compactos para o Assistente ter espaço: o que
 * tem em cada turno, o de agora em destaque (fundo mar) e o "Feito" quando tudo nele foi feito.
 * Apagar e mudar de lugar ficam no Cronograma, que mostra o dia inteiro.
 */
export function TurnosDoDia({
  data,
  atividades,
  bloqueados,
  turnoEmAndamento,
  aoMarcarFeita,
  travado,
}: {
  data: string;
  atividades: Atividade[];
  bloqueados: TurnoBloqueado[];
  /** O turno de agora, só quando o dia mostrado é hoje. */
  turnoEmAndamento: Turno | null;
  aoMarcarFeita: AoMarcarFeita;
  /** Uma gravação da tela ainda não voltou, inclusive um marcar feita: o círculo fica apagado até ela voltar. */
  travado: boolean;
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
            travado={travado}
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
  travado,
}: {
  turno: Turno;
  atividades: Atividade[];
  bloqueio: TurnoBloqueado | undefined;
  agora: boolean;
  aoMarcarFeita: AoMarcarFeita;
  travado: boolean;
}) {
  const feito = turnoFeito(atividades);
  // Mostra o que vem a seguir no turno: a primeira ainda por fazer (ou a primeira, se tudo foi feito).
  const principal = atividades.find((atividade) => atividade.estado !== "feita") ?? atividades[0];
  const outras = atividades.length - 1;
  const corSuave = agora ? "text-mar-claro" : "text-texto-suave";

  return (
    <section
      aria-label={agora ? `${ROTULO_TURNO[turno]}, agora` : ROTULO_TURNO[turno]}
      aria-current={agora ? "time" : undefined}
      className={`grid content-start gap-1 rounded-[20px] border px-[18px] pb-4 pt-3.5 ${
        agora ? "border-mar bg-mar text-branco" : "border-borda bg-cartao text-texto"
      }`}
    >
      <header className={`flex h-7 items-center gap-2 text-menor font-bold ${corSuave}`}>
        <Icone nome={turno} tamanho={18} />
        <h3 className="font-sans text-menor font-bold tracking-normal">{ROTULO_TURNO[turno]}</h3>
        <span className="ml-auto">
          <SituacaoDoTurno feito={feito} agora={agora} />
        </span>
      </header>

      {principal ? (
        <AtividadeDoTurno atividade={principal} agora={agora} aoMarcarFeita={aoMarcarFeita} travado={travado} />
      ) : (
        <p className={`text-corpo-grande font-bold leading-snug ${corSuave}`}>
          {bloqueio ? "Turno ocupado" : "Livre"}
        </p>
      )}

      {!principal && bloqueio?.motivo && <p className={`text-menor ${corSuave}`}>{bloqueio.motivo}</p>}
      {outras > 0 && (
        <p className={`text-menor font-semibold ${corSuave}`}>
          e mais {outras} {outras === 1 ? "programa" : "programas"}
        </p>
      )}
    </section>
  );
}

/** "✓ Feito" quando tudo do turno foi feito; senão, o selo Agora no turno de agora. */
function SituacaoDoTurno({ feito, agora }: { feito: boolean; agora: boolean }) {
  if (feito) {
    return (
      <span className={`flex items-center gap-1 ${agora ? "text-branco" : "text-mar"}`}>
        <Icone nome="ok" tamanho={18} />
        Feito
      </span>
    );
  }
  if (!agora) return null;
  return (
    <Etiqueta tipo="agoraSobreMar" compacta>
      Agora
    </Etiqueta>
  );
}

// O círculo de feita no cartão claro e no cartão do turno de agora (fundo mar). Apagado, a borda
// não acende ao passar o mouse.
const ESTILO_DO_CIRCULO = {
  sobreCartao: { feita: "border-mar bg-mar text-branco", aFazer: "border-borda not-disabled:hover:border-mar" },
  sobreMar: {
    feita: "border-branco bg-branco text-mar",
    aFazer: "border-branco/55 not-disabled:hover:border-branco",
  },
};

/** Título e "15h, ingresso já comprado", com o círculo de feita na linha do título. */
function AtividadeDoTurno({
  atividade,
  agora,
  aoMarcarFeita,
  travado,
}: {
  atividade: Atividade;
  agora: boolean;
  aoMarcarFeita: AoMarcarFeita;
  travado: boolean;
}) {
  const feita = atividade.estado === "feita";
  const corSuave = agora ? "text-mar-claro" : "text-texto-suave";
  const estiloDoTitulo = feita ? `line-through ${corSuave}` : "";
  const detalhe =
    atividade.duracao === "dia_todo"
      ? "O dia todo"
      : [atividade.horario && horarioCurto(atividade.horario), atividade.local].filter(Boolean).join(", ");

  return (
    <>
      <div className="flex items-start gap-2">
        <p className={`min-w-0 flex-1 text-corpo-grande font-bold leading-snug ${estiloDoTitulo}`}>
          {atividade.titulo}
        </p>
        <button
          type="button"
          onClick={() => aoMarcarFeita(atividade, !feita)}
          disabled={travado}
          aria-pressed={feita}
          aria-label={`Feita: ${atividade.titulo}`}
          className={`mt-px grid size-[26px] shrink-0 place-items-center rounded-full border-2 transition disabled:opacity-50 ${
            ESTILO_DO_CIRCULO[agora ? "sobreMar" : "sobreCartao"][feita ? "feita" : "aFazer"]
          }`}
        >
          {feita && <Icone nome="ok" tamanho={14} />}
        </button>
      </div>
      {detalhe && <p className={`text-menor ${corSuave}`}>{detalhe}</p>}
    </>
  );
}
