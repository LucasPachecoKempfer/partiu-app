"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Botao } from "@/componentes/Botao";
import { entrar, reenviarConfirmacao, usarSemConta } from "@/servidor/acoes/conta";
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
import type { AvisoAoEntrar } from "./avisos";

/**
 * "Entrar na sua conta" (prancha 02). Deu certo, a ação leva ao Início.
 * `erroDoGoogle` é o aviso de quando a entrada com o Google voltou sem dar certo; `aviso` diz por
 * que a pessoa chegou aqui: a conta apagada, a sessão que terminou (às vezes no meio do Salvar da
 * tela Férias) ou o "entre de novo" antes de apagar a conta (./avisos.ts).
 */
export function FormularioEntrar({ erroDoGoogle, aviso }: { erroDoGoogle?: string; aviso?: AvisoAoEntrar }) {
  const [estado, enviar, enviando] = useActionState(entrar, { erro: erroDoGoogle });
  const [reenvio, reenviar, reenviando] = useActionState(reenviarConfirmacao, {});

  // Pediu de novo o link de confirmação: mostra "Confira seu e-mail" para esse endereço.
  if (reenvio.enviadoPara) return <ConfiraSeuEmail email={reenvio.enviadoPara} reenviar={reenviarConfirmacao} />;

  return (
    <>
      <TituloDaConta titulo="Entrar na sua conta" subtitulo="Seu plano de férias está esperando por você." />
      <AvisoDeCookiesBloqueados paraQue="para entrar na conta ou usar sem conta" />
      {aviso && <AvisoDaChegada aviso={aviso} />}
      <form action={enviar} noValidate className="grid gap-5">
        <CampoDaConta
          id="entrar-email"
          name="email"
          rotulo="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="bia@exemplo.com"
          defaultValue={estado.valores?.email}
          erro={estado.erros?.email}
        />
        <div>
          <CampoSenha
            id="entrar-senha"
            name="senha"
            rotulo="Senha"
            autoComplete="current-password"
            erro={estado.erros?.senha}
          />
          <p className="mt-2.5 text-right">
            <Link href="/esqueci-a-senha" className="text-menor font-semibold text-mar hover:underline">
              Esqueci minha senha
            </Link>
          </p>
        </div>
        <AvisoDeErro texto={estado.erro} />
        <BotaoComCaptcha renovarCom={estado} disabled={enviando} className="w-full">
          {enviando ? "Entrando…" : "Entrar"}
        </BotaoComCaptcha>
      </form>

      {estado.faltaConfirmar && (
        <form action={reenviar} className="mt-3">
          <input type="hidden" name="email" value={estado.valores?.email ?? ""} />
          <AvisoDeErro texto={reenvio.erro} />
          <BotaoComCaptcha renovarCom={reenvio} variante="texto" disabled={reenviando} className="w-full">
            Mandar o link de confirmação de novo
          </BotaoComCaptcha>
        </form>
      )}

      <div className="mt-6 grid gap-5">
        <Separador />
        <BotaoDoGoogle />
        <form action={usarSemConta}>
          <Botao type="submit" variante="secundario" className="w-full">
            Usar sem conta
          </Botao>
        </form>
        <p className="text-menor text-texto-suave">
          Sem conta, você monta o cronograma à mão e ele fica salvo só neste navegador.
        </p>
        <p className="text-center text-texto-suave">
          Ainda não tem conta?{" "}
          <Link href="/criar-conta" className="font-bold text-mar hover:underline">
            Criar conta
          </Link>
        </p>
      </div>
    </>
  );
}

/** O aviso no alto do cartão: em verde, quando só explica; em coral, quando algo não foi salvo. */
function AvisoDaChegada({ aviso }: { aviso: AvisoAoEntrar }) {
  const ehErro = aviso.tipo === "erro";
  return (
    <p
      role={ehErro ? "alert" : "status"}
      className={`-mt-2 mb-5 rounded-cartao px-4 py-3 font-semibold ${ehErro ? "bg-coral-claro text-coral-texto" : "bg-mar-claro text-mar"}`}
    >
      {aviso.texto}
    </p>
  );
}
