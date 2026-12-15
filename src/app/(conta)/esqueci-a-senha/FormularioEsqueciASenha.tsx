"use client";

import Link from "next/link";
import { useActionState } from "react";
import { pedirNovaSenha } from "@/servidor/acoes/conta";
import { BotaoComCaptcha } from "../Captcha";
import { ConfiraSeuEmail } from "../ConfiraSeuEmail";
import { AvisoDeErro, CampoDaConta, TituloDaConta } from "../pecas";

/**
 * "Esqueceu a senha?" (tela 13, estados A e B). O link do e-mail abre a página /confirmar.
 *
 * A tela 13 pede "Essa conta usa o Google para entrar" para quem entra com o Google. Dizer isso só
 * para essas contas revelaria quem está cadastrado, e a resposta aqui é a mesma para qualquer
 * e-mail. Então a lembrança aparece para todo mundo, antes de pedir o link.
 */
export function FormularioEsqueciASenha() {
  const [estado, enviar, enviando] = useActionState(pedirNovaSenha, {});

  if (estado.enviadoPara) return <ConfiraSeuEmail email={estado.enviadoPara} reenviar={pedirNovaSenha} />;

  return (
    <>
      <TituloDaConta titulo="Esqueceu a senha?" subtitulo="Mandamos um link para você criar outra." />
      <form action={enviar} noValidate className="grid gap-5">
        <CampoDaConta
          id="esqueci-email"
          name="email"
          rotulo="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="bia@exemplo.com"
          defaultValue={estado.valores?.email}
          erro={estado.erros?.email}
        />
        <AvisoDeErro texto={estado.erro} />
        <BotaoComCaptcha renovarCom={estado} disabled={enviando} className="w-full">
          {enviando ? "Enviando…" : "Enviar link"}
        </BotaoComCaptcha>
      </form>
      <p className="mt-5 text-center text-texto-suave">
        Se você entra com o Google, não precisa de senha: use “Continuar com Google” em Entrar.
      </p>
      <p className="mt-4 text-center">
        <Link href="/entrar" className="font-bold text-mar hover:underline">
          Voltar para entrar
        </Link>
      </p>
    </>
  );
}
