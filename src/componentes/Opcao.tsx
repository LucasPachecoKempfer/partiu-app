import type { ReactNode } from "react";
import { Icone } from "./Icone";

type PropsOpcao = {
  /** radio: escolhe uma (Quem vai). checkbox: escolhe várias (Gostos). */
  tipo: "radio" | "checkbox";
  nome: string;
  marcada: boolean;
  aoMudar: () => void;
  children: ReactNode;
};

const MARCADA = "border-mar bg-mar-claro text-mar";
const DESMARCADA = "border-borda bg-cartao text-texto hover:bg-branco";

/**
 * Pílula de escolha da prancha 10 ("Família", "Praia").
 * Por baixo é um radio ou checkbox de verdade, para funcionar no teclado e no leitor de tela.
 */
export function OpcaoPilula({ tipo, nome, marcada, aoMudar, children }: PropsOpcao) {
  return (
    <label
      className={`inline-flex h-[42px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-4 font-semibold ${
        marcada ? MARCADA : DESMARCADA
      }`}
    >
      <input type={tipo} name={nome} checked={marcada} onChange={aoMudar} className="sr-only" />
      {tipo === "checkbox" && marcada && <Icone nome="ok" tamanho={16} />}
      {children}
    </label>
  );
}

/** Cartão de escolha com título e explicação, como o ritmo ("Intenso, 3 turnos por dia"). Sempre radio. */
export function OpcaoCartao({
  nome,
  marcada,
  aoMudar,
  titulo,
  descricao,
}: Omit<PropsOpcao, "tipo" | "children"> & { titulo: string; descricao: string }) {
  return (
    <label
      className={`flex cursor-pointer flex-col rounded-cartao border-[1.5px] px-4 py-3 ${
        marcada ? MARCADA : DESMARCADA
      }`}
    >
      <input type="radio" name={nome} checked={marcada} onChange={aoMudar} className="sr-only" />
      <span className="font-bold">{titulo}</span>
      <span className="text-menor text-texto-suave">{descricao}</span>
    </label>
  );
}
