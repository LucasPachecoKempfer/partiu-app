import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Icone, type NomeIcone } from "./Icone";

type Variante = "principal" | "secundario" | "texto";

const ESTILO: Record<Variante, string> = {
  principal: "bg-mar text-branco hover:brightness-110",
  secundario: "bg-cartao text-texto border-[1.5px] border-borda hover:bg-branco",
  texto: "bg-transparent text-mar hover:underline px-2",
};

function classesDoBotao(variante: Variante, className: string) {
  return `inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-botao px-[22px] text-corpo font-semibold leading-none transition disabled:opacity-50 ${ESTILO[variante]} ${className}`;
}

// ComponentProps<"button"> inclui o ref (React 19), para quem precisa devolver o foco ao botão.
type Props = ComponentProps<"button"> & { variante?: Variante; children: ReactNode };

/** Botões do guia visual: "Adicionar ao cronograma" (principal), "Agora não" (secundário), "Ver mês" (texto). */
export function Botao({ variante = "principal", className = "", type = "button", ...resto }: Props) {
  return <button type={type} className={classesDoBotao(variante, className)} {...resto} />;
}

/** Link com cara de botão, para quando o toque leva a outra página. */
export function BotaoLink({
  variante = "principal",
  className = "",
  ...resto
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={classesDoBotao(variante, className)} {...resto} />;
}

/** Botão quadrado só com ícone (fechar, adicionar). O rótulo é obrigatório para leitores de tela. */
export function BotaoIcone({
  icone,
  rotulo,
  destaque = false,
  className = "",
  type = "button",
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { icone: NomeIcone; rotulo: string; destaque?: boolean }) {
  return (
    <button
      type={type}
      aria-label={rotulo}
      title={rotulo}
      className={`inline-flex size-11 items-center justify-center rounded-[12px] transition ${
        destaque ? "bg-mar text-branco hover:brightness-110" : "bg-cartao text-texto border-[1.5px] border-borda"
      } ${className}`}
      {...resto}
    >
      <Icone nome={icone} />
    </button>
  );
}
