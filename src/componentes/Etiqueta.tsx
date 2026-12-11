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
export function Etiqueta({
  tipo = "neutra",
  compacta = false,
  children,
}: {
  tipo?: Tipo;
  /** 28 px em vez de 34: cabe na linha do turno, nos cartões do Início. */
  compacta?: boolean;
  children: ReactNode;
}) {
  const tamanho = compacta ? "h-7 px-3" : "h-[34px] px-3.5";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full text-menor font-semibold leading-none ${tamanho} ${ESTILO[tipo]}`}
    >
      {(tipo === "agora" || tipo === "agoraSobreMar") && <span aria-hidden="true" className="size-2 rounded-full bg-coral" />}
      {children}
    </span>
  );
}
