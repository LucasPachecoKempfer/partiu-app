"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Icone } from "@/componentes/Icone";
import type { EstadoDaConta } from "@/servidor/acoes/conta";
import { BotaoComCaptcha } from "./Captcha";
import { AvisoDeErro } from "./pecas";

/** Quanto esperar para liberar o "Reenviar": evita mandar vários e-mails seguidos (tela 13, estado B). */
const SEGUNDOS_PARA_REENVIAR = 60;

type AcaoDeReenviar = (anterior: EstadoDaConta, formulario: FormData) => Promise<EstadoDaConta>;

/**
 * "Confira seu e-mail": depois de criar conta ou de pedir uma senha nova. A mensagem é a mesma
 * tenha o e-mail conta ou não, para não revelar quem está cadastrado.
 */
export function ConfiraSeuEmail({ email, reenviar }: { email: string; reenviar: AcaoDeReenviar }) {
  const [estado, enviar, enviando] = useActionState(reenviar, {});
  const [reenvios, setReenvios] = useState(0);
  const [liberaEm, setLiberaEm] = useState(() => daquiA(SEGUNDOS_PARA_REENVIAR));
  const segundos = useSegundosAte(liberaEm);

  function reenviarAgora(formulario: FormData) {
    enviar(formulario);
    setReenvios(reenvios + 1);
    setLiberaEm(daquiA(SEGUNDOS_PARA_REENVIAR)); // recomeça a contagem
  }

  return (
    <div className="mt-6">
      <span className="grid size-14 place-items-center rounded-full bg-mar-claro text-mar">
        <Icone nome="envelope" tamanho={28} />
      </span>
      <h1 className="mt-5 text-titulo-secao">Confira seu e-mail</h1>
      <p className="mt-1.5 text-texto-suave">
        Mandamos o link para <strong className="font-semibold text-texto">{email}</strong>. Ele vale por 1 hora.
      </p>

      <form action={reenviarAgora} className="mt-7 grid gap-4">
        <input type="hidden" name="email" value={email} />
        <AvisoDeErro texto={estado.erro} />
        {reenvios > 0 && !estado.erro && !enviando && (
          <p role="status" className="font-semibold text-mar">
            Mandamos de novo.
          </p>
        )}
        <BotaoComCaptcha
          renovarCom={estado}
          variante="secundario"
          disabled={segundos > 0 || enviando}
          className="w-full"
        >
          {segundos > 0 ? `Reenviar em ${segundos} s` : "Reenviar"}
        </BotaoComCaptcha>
      </form>
      <p className="mt-6 text-center">
        <Link href="/entrar" className="font-bold text-mar hover:underline">
          Voltar para entrar
        </Link>
      </p>
    </div>
  );
}

function daquiA(segundos: number): number {
  return Date.now() + segundos * 1000;
}

/** Quantos segundos faltam até `momento` (em milissegundos, como Date.now), contados a cada segundo. */
function useSegundosAte(momento: number): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(relogio);
  }, []);
  return Math.max(0, Math.ceil((momento - agora) / 1000));
}
