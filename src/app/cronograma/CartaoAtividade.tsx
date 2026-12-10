import { BolinhaCategoria } from "@/componentes/BolinhaCategoria";
import { Etiqueta } from "@/componentes/Etiqueta";
import { Icone } from "@/componentes/Icone";
import { horarioCurto } from "@/dominio/turnos";
import type { Atividade } from "@/repositorio/tipos";

/**
 * Uma atividade no cronograma: bolinha da categoria, título, horário e local, e o círculo de feita.
 * A do turno de agora fica em destaque (fundo mar); a feita fica riscada e sem fundo.
 */
export function CartaoAtividade({
  atividade,
  emAndamento,
  aoMarcarFeita,
}: {
  atividade: Atividade;
  emAndamento: boolean;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
}) {
  const feita = atividade.estado === "feita";
  const destaque = emAndamento && !feita;
  const detalhe = [atividade.horario && horarioCurto(atividade.horario), atividade.local]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      className={`flex items-center gap-4 rounded-[18px] border px-[22px] py-[18px] ${
        destaque ? "border-mar bg-mar text-branco" : feita ? "border-borda" : "border-borda bg-cartao"
      }`}
    >
      <Bolinha atividade={atividade} sobreMar={destaque} />

      <div className="min-w-0 flex-1">
        <p className={`font-bold ${feita ? "text-texto-suave line-through" : ""}`}>{atividade.titulo}</p>
        {detalhe && (
          <p className={`text-menor ${destaque ? "text-mar-claro" : "text-texto-suave"}`}>{detalhe}</p>
        )}
        {atividade.estado === "ficou_para_tras" && (
          <span className="mt-2 inline-block">
            <Etiqueta tipo="atrasada">Ficou para trás</Etiqueta>
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => aoMarcarFeita(atividade, !feita)}
        aria-pressed={feita}
        aria-label={`Feita: ${atividade.titulo}`}
        className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-branco transition ${
          feita ? "border-mar bg-mar" : destaque ? "border-branco/55" : "border-borda hover:border-mar"
        }`}
      >
        {feita && <Icone nome="ok" tamanho={16} />}
      </button>
    </div>
  );
}

/** A categoria é opcional; sem ela, um círculo vazio guarda o alinhamento. */
function Bolinha({ atividade, sobreMar }: { atividade: Atividade; sobreMar: boolean }) {
  if (!atividade.categoria) {
    return <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2 border-borda" />;
  }
  return (
    <span className={`inline-flex shrink-0 rounded-full ${sobreMar ? "ring-2 ring-branco" : ""}`}>
      <BolinhaCategoria categoria={atividade.categoria} />
    </span>
  );
}
