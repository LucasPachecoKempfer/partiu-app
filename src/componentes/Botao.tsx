import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Icone, type NomeIcone } from "./Icone";

type Variante = "principal" | "secundario" | "selecionado" | "sobreCor" | "texto" | "perigo";

// not-disabled:hover: botão desativado não acende. Vale também no BotaoLink, que é um <a>.
const ESTILO: Record<Variante, string> = {
  principal: "bg-mar text-branco not-disabled:hover:brightness-110",
  secundario: "bg-cartao text-texto border-[1.5px] border-borda not-disabled:hover:bg-branco",
  // O secundário ligado, como "Fechar mês" com o mês aberto.
  selecionado: "bg-mar-claro text-mar border-[1.5px] border-mar not-disabled:hover:bg-branco",
  // Claro e sem borda, para ficar sobre um cartão colorido ("Remarcar para amanhã" no coral).
  sobreCor: "bg-cartao text-texto not-disabled:hover:bg-branco",
  texto: "bg-transparent text-mar not-disabled:hover:underline",
  // O "Apagar" da confirmação: o vermelho do texto coral, que dá contraste com o branco.
  perigo: "bg-coral-texto text-branco not-disabled:hover:brightness-110",
};

/**
 * Altura e espaço dos lados ficam aqui, e não no className de quem usa: duas classes de
 * altura no mesmo botão empatam, e quem ganha é a ordem do CSS, não a ordem no código.
 */
function medidas(variante: Variante, compacto: boolean) {
  const altura = compacto ? "h-11" : "h-[52px]";
  if (variante === "texto") return `${altura} px-2`;
  return `${altura} ${compacto ? "px-4" : "px-[22px]"}`;
}

function classesDoBotao(variante: Variante, compacto: boolean, className: string) {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-botao text-corpo font-semibold leading-none transition disabled:opacity-50 ${medidas(variante, compacto)} ${ESTILO[variante]} ${className}`;
}

type Opcoes = {
  variante?: Variante;
  /** 44 px em vez de 52: para botões ao lado de títulos e dentro de cartões ("Hoje", "Ver mês"). */
  compacto?: boolean;
};

// ComponentProps<"button"> inclui o ref (React 19), para quem precisa devolver o foco ao botão.
type Props = ComponentProps<"button"> & Opcoes & { children: ReactNode };

/** Botões do guia visual: "Adicionar ao cronograma" (principal), "Agora não" (secundário), "Ver mês" (texto). */
export function Botao({ variante = "principal", compacto = false, className = "", type = "button", ...resto }: Props) {
  return <button type={type} className={classesDoBotao(variante, compacto, className)} {...resto} />;
}

/** Link com cara de botão, para quando o toque leva a outra página. */
export function BotaoLink({
  variante = "principal",
  compacto = false,
  className = "",
  ...resto
}: ComponentProps<typeof Link> & Opcoes) {
  return <Link className={classesDoBotao(variante, compacto, className)} {...resto} />;
}

/**
 * Um <a> comum com cara de botão, para rotas de servidor (como /entrar/google). O Link do Next
 * pré-carrega o destino, e pré-carregar uma rota de servidor já a executaria.
 */
export function BotaoAncora({ variante = "principal", compacto = false, className = "", ...resto }: ComponentProps<"a"> & Opcoes) {
  return <a className={classesDoBotao(variante, compacto, className)} {...resto} />;
}

/** Botão quadrado só com ícone (fechar, adicionar). O rótulo é obrigatório para leitores de tela. */
export function BotaoIcone({
  icone,
  rotulo,
  destaque = false,
  compacto = false,
  className = "",
  type = "button",
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icone: NomeIcone;
  rotulo: string;
  destaque?: boolean;
  /** 36 px em vez de 44, para caber ao lado de um título sem aumentar a linha. */
  compacto?: boolean;
}) {
  return (
    <button
      type={type}
      aria-label={rotulo}
      title={rotulo}
      className={`inline-flex shrink-0 items-center justify-center transition disabled:opacity-40 ${
        compacto ? "size-9 rounded-[10px]" : "size-11 rounded-[12px]"
      } ${
        destaque
          ? "bg-mar text-branco not-disabled:hover:brightness-110"
          : "bg-cartao text-texto border-[1.5px] border-borda not-disabled:hover:border-mar not-disabled:hover:bg-branco"
      } ${className}`}
      {...resto}
    >
      <Icone nome={icone} />
    </button>
  );
}
