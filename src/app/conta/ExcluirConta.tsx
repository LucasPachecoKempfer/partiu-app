"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Botao } from "@/componentes/Botao";
import { ESTILO_CAMPO, ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { confirmacaoParaApagar } from "@/esquemas/conta";
import { apagarConta } from "@/servidor/acoes/minha-conta";

const ID_DO_CAMPO = "excluir-conta-email";
const ID_DO_ERRO = "excluir-conta-erro";

/** Para onde vai quem apagou a conta: Entrar, com o aviso de que deu certo. */
const DEPOIS_DE_APAGAR = "/entrar?aviso=conta-apagada";

/**
 * "Excluir conta" (tela 14): pede para digitar o e-mail da conta, para ninguém apagar por engano.
 * Deu certo, vai para Entrar e pede ao servidor as telas de novo: sem a sessão, o layout deixa de
 * ler o plano da conta.
 */
export function ExcluirConta() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string>();
  const [apagando, setApagando] = useState(false);

  async function apagar(evento: FormEvent) {
    evento.preventDefault();
    const confirmacao = confirmacaoParaApagar.safeParse({ email });
    if (!confirmacao.success) {
      setErro(confirmacao.error.issues[0]?.message);
      return;
    }

    setApagando(true);
    setErro(undefined);
    const resultado = await apagarConta(confirmacao.data);
    if (resultado.ok && resultado.dados === "apagada") {
      router.replace(DEPOIS_DE_APAGAR);
      router.refresh();
      return;
    }
    setApagando(false);
    setErro(
      resultado.ok ? "Esse não é o e-mail desta conta." : "Não deu para apagar a conta agora. Tente de novo.",
    );
  }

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
            setErro(undefined);
          }}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? ID_DO_ERRO : undefined}
          className={ESTILO_CAMPO}
        />
        <MensagemDeErro id={ID_DO_ERRO} texto={erro} />
      </div>
      <Botao type="submit" variante="perigo" disabled={apagando || !email.trim()}>
        {apagando ? "Apagando…" : "Excluir conta"}
      </Botao>
    </form>
  );
}
