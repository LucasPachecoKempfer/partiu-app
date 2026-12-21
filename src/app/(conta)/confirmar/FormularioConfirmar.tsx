"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Botao } from "@/componentes/Botao";
import type { TipoDeLink } from "@/esquemas/conta";
import { confirmarLink } from "@/servidor/acoes/conta";
import { AvisoDeCookiesBloqueados, AvisoDeErro, TituloDaConta } from "../pecas";

const TEXTOS: Record<TipoDeLink, { titulo: string; subtitulo: string; botao: string; semCookies: string }> = {
  cadastro: {
    titulo: "Confirmar seu e-mail",
    subtitulo: "Falta um toque para entrar no Partiu.",
    botao: "Confirmar e entrar",
    semCookies: "para entrar depois de confirmar o e-mail",
  },
  senha: {
    titulo: "Criar uma nova senha",
    subtitulo: "Toque para continuar e escolher a senha nova.",
    botao: "Continuar",
    semCookies: "para criar a senha nova",
  },
};

/**
 * A página do link dos e-mails. Confirma só no toque do botão (POST), nunca ao abrir:
 * leitores de e-mail que abrem links sozinhos não gastam o link da pessoa. Com os cookies
 * bloqueados, o aviso aparece antes do toque: o link seria gasto, e a sessão que ele abre, perdida.
 */
export function FormularioConfirmar({ tokenHash, tipo }: { tokenHash: string; tipo: TipoDeLink }) {
  const [estado, enviar, enviando] = useActionState(confirmarLink, {});
  const textos = TEXTOS[tipo];

  return (
    <>
      <TituloDaConta titulo={textos.titulo} subtitulo={textos.subtitulo} />
      <AvisoDeCookiesBloqueados paraQue={textos.semCookies} />
      <form action={enviar} className="grid gap-5">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="tipo" value={tipo} />
        <AvisoDeErro texto={estado.erro} />
        {estado.linkVencido ? (
          <LinkParaPedirOutro tipo={tipo} />
        ) : (
          <Botao type="submit" disabled={enviando} className="w-full">
            {textos.botao}
          </Botao>
        )}
      </form>
    </>
  );
}

/** Link vencido ou já usado: o caminho para conseguir outro. */
export function LinkParaPedirOutro({ tipo }: { tipo: TipoDeLink }) {
  const destino = tipo === "senha" ? "/esqueci-a-senha" : "/entrar";
  const rotulo = tipo === "senha" ? "Pedir outro link" : "Ir para entrar";
  return (
    <p className="text-center">
      <Link href={destino} className="font-bold text-mar hover:underline">
        {rotulo}
      </Link>
    </p>
  );
}
