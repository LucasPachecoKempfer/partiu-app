"use client";

import Link from "next/link";
import { useActionState } from "react";
import { REGRA_DA_SENHA, TAMANHO_MINIMO_DA_SENHA } from "@/esquemas/conta";
import { criarConta, reenviarConfirmacao } from "@/servidor/acoes/conta";
import { BotaoComCaptcha } from "../Captcha";
import { ConfiraSeuEmail } from "../ConfiraSeuEmail";
import {
  AvisoDeCookiesBloqueados,
  AvisoDeErro,
  BotaoDoGoogle,
  CampoDaConta,
  CampoSenha,
  Separador,
  TituloDaConta,
} from "../pecas";

/**
 * "Criar sua conta" (tela 12). A conta só passa a valer depois do link mandado por e-mail:
 * assim ninguém cria conta com o e-mail de outra pessoa.
 */
export function FormularioCriarConta() {
  const [estado, enviar, enviando] = useActionState(criarConta, {});

  if (estado.enviadoPara) return <ConfiraSeuEmail email={estado.enviadoPara} reenviar={reenviarConfirmacao} />;

  return (
    <>
      <TituloDaConta
        titulo="Criar sua conta"
        subtitulo="Leva menos de um minuto. Seu plano fica salvo em qualquer aparelho."
      />
      <AvisoDeCookiesBloqueados paraQue="para entrar na conta depois de criá-la" />
      <form action={enviar} noValidate className="grid gap-5">
        <CampoDaConta
          id="criar-nome"
          name="nome"
          rotulo="Como quer ser chamado?"
          autoComplete="given-name"
          maxLength={80}
          placeholder="Bia"
          defaultValue={estado.valores?.nome}
          erro={estado.erros?.nome}
        />
        <CampoDaConta
          id="criar-email"
          name="email"
          rotulo="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="bia@exemplo.com"
          defaultValue={estado.valores?.email}
          erro={estado.erros?.email}
        />
        <CampoSenha
          id="criar-senha"
          name="senha"
          rotulo="Senha"
          autoComplete="new-password"
          minLength={TAMANHO_MINIMO_DA_SENHA}
          ajuda={REGRA_DA_SENHA}
          erro={estado.erros?.senha}
        />
        <AvisoDeErro texto={estado.erro} />
        <BotaoComCaptcha renovarCom={estado} disabled={enviando} className="w-full">
          {enviando ? "Criando…" : "Criar conta"}
        </BotaoComCaptcha>
      </form>
      <div className="mt-6 grid gap-5">
        <Separador />
        <BotaoDoGoogle />
      </div>
      <p className="mt-6 text-center text-texto-suave">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-bold text-mar hover:underline">
          Entrar
        </Link>
      </p>
    </>
  );
}
