"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Botao } from "@/componentes/Botao";
import { ESTILO_CAMPO, ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { confirmacaoParaApagar } from "@/esquemas/conta";
import { MINUTOS_DA_ENTRADA_RECENTE } from "@/servidor/entrada-recente";
import { apagarConta, entrarDeNovo, type ResultadoDeApagar } from "@/servidor/acoes/minha-conta";
import type { Resultado } from "@/servidor/acoes/protegida";
import { pedirAoServidor, tratarAFalha } from "./resposta-do-servidor";

const ID_DO_CAMPO = "excluir-conta-email";
const ID_DO_ERRO = "excluir-conta-erro";

/** Para onde vai quem apagou a conta: Entrar, com o aviso de que deu certo. */
const DEPOIS_DE_APAGAR = "/entrar?aviso=conta-apagada";

const FALHOU = "Não deu para apagar a conta agora. Tente de novo.";

/**
 * "Excluir conta" (tela 14): pede para digitar o e-mail da conta, para ninguém apagar por engano,
 * e uma entrada recente. Deu certo, vai para Entrar e pede ao servidor as telas de novo: sem a
 * sessão, o layout deixa de ler o plano da conta.
 */
export function ExcluirConta() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [apagando, setApagando] = useState(false);
  const [precisaEntrarDeNovo, setPrecisaEntrarDeNovo] = useState(false);

  async function apagar(evento: FormEvent) {
    evento.preventDefault();
    const confirmacao = confirmacaoParaApagar.safeParse({ email });
    if (!confirmacao.success) {
      setErro(confirmacao.error.issues[0]?.message ?? null);
      return;
    }

    setApagando(true);
    setErro(null);
    const resultado = await pedirAoServidor(() => apagarConta(confirmacao.data));
    if (resultado?.ok && resultado.dados === "apagada") {
      router.replace(DEPOIS_DE_APAGAR);
      router.refresh();
      return;
    }
    setApagando(false);
    if (resultado?.ok && resultado.dados === "entrar_de_novo") setPrecisaEntrarDeNovo(true);
    else setErro(mensagemDeErro(resultado));
  }

  if (precisaEntrarDeNovo) return <EntrarDeNovo />;

  return (
    <form onSubmit={apagar} noValidate className="grid w-full justify-items-start gap-4">
      <p className="text-texto-suave">
        Apaga a conta com todas as viagens e atividades. Não dá para desfazer. Se quiser guardar o plano, baixe os
        seus dados antes.
      </p>
      <div className="w-full max-w-[420px]">
        <label htmlFor={ID_DO_CAMPO} className={ESTILO_TITULO_PERGUNTA}>
          Para confirmar, digite o e-mail da conta
        </label>
        <input
          id={ID_DO_CAMPO}
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(evento) => {
            setEmail(evento.target.value);
            setErro(null);
          }}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? ID_DO_ERRO : undefined}
          className={ESTILO_CAMPO}
        />
        <MensagemDeErro id={ID_DO_ERRO} texto={erro ?? undefined} />
      </div>
      <Botao type="submit" variante="perigo" disabled={apagando || !email.trim()}>
        {apagando ? "Apagando…" : "Excluir conta"}
      </Botao>
    </form>
  );
}

/** O e-mail digitado não é o da conta, ou a ação falhou (veja tratarAFalha). */
function mensagemDeErro(resultado: Resultado<ResultadoDeApagar> | null): string | null {
  if (!resultado?.ok) return tratarAFalha(resultado, FALHOU);
  return resultado.dados === "email_nao_confere" ? "Esse não é o e-mail desta conta." : null;
}

/**
 * A entrada é antiga demais para apagar a conta: uma sessão esquecida aberta num computador
 * emprestado não basta. "Entrar de novo" sai e leva para Entrar; depois, a pessoa volta para cá.
 */
function EntrarDeNovo() {
  return (
    <form action={entrarDeNovo} className="grid w-full justify-items-start gap-4">
      <p role="status" className="text-texto-suave">
        Por segurança, só dá para apagar a conta até {MINUTOS_DA_ENTRADA_RECENTE} minutos depois de entrar. Entre de
        novo e você volta para esta página.
      </p>
      <Botao type="submit">
        Entrar de novo
      </Botao>
    </form>
  );
}
