import { ROTULO_TURNO, type Turno } from "@/dominio/tipos";
import { FAIXA_TURNO } from "@/dominio/turnos";
import { Etiqueta } from "./Etiqueta";
import { Icone } from "./Icone";

/** Cartão de turno (Manhã, Tarde, Noite). Quando chega a hora, o turno fica selecionado sozinho. */
export function CartaoTurno({ turno, agora = false }: { turno: Turno; agora?: boolean }) {
  return (
    <div
      aria-current={agora ? "time" : undefined}
      className={`flex flex-col gap-1.5 rounded-cartao border-[1.5px] p-4 ${
        agora ? "border-mar bg-mar text-branco" : "border-borda bg-cartao text-texto"
      }`}
    >
      <span className="flex items-center gap-2 font-semibold">
        <Icone nome={turno} />
        {ROTULO_TURNO[turno]}
      </span>
      <span className={`text-menor ${agora ? "text-mar-claro" : "text-texto-suave"}`}>{FAIXA_TURNO[turno].texto}</span>
      {agora && (
        <span className="mt-1">
          <Etiqueta tipo="agoraSobreMar">Agora</Etiqueta>
        </span>
      )}
    </div>
  );
}
