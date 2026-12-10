import type { ReactNode } from "react";

type Tipo = "turno" | "agora" | "agoraSobreMar" | "atrasada" | "neutra";

const ESTILO: Record<Tipo, string> = {
  turno: "bg-mar-claro text-mar",
  agora: "bg-coral-claro text-coral-texto",
  agoraSobreMar: "bg-branco text-coral-texto",
  atrasada: "bg-coral-claro text-coral-texto",
  neutra: "bg-chip text-texto",
};

/** Etiquetas do guia visual: "Tarde", "Agora", "Ficou para trás", "De graça". */
export function Etiqueta({ tipo = "neutra", children }: { tipo?: Tipo; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-menor font-semibold leading-none ${ESTILO[tipo]}`}
    >
      {(tipo === "agora" || tipo === "agoraSobreMar") && <span aria-hidden="true" className="size-2 rounded-full bg-coral" />}
      {children}
    </span>
  );
}
