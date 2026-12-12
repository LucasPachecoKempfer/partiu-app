"use client";

import { useActionState } from "react";
import { Botao } from "@/componentes/Botao";
import { REGRA_DA_SENHA, TAMANHO_MINIMO_DA_SENHA } from "@/esquemas/conta";
import { salvarNovaSenha } from "@/servidor/acoes/conta";
import { AvisoDeErro, CampoSenha, TituloDaConta } from "../pecas";

/** "Crie uma nova senha" (tela 13, estado C). Salvou, a ação leva ao Início. */
export function FormularioNovaSenha() {
  const [estado, enviar, enviando] = useActionState(salvarNovaSenha, {});

  return (
    <>
      <TituloDaConta titulo="Crie uma nova senha" subtitulo="Depois de salvar, você já entra no Partiu." />
      <form action={enviar} noValidate className="grid gap-5">
        <CampoSenha
          id="nova-senha"
          name="senha"
          rotulo="Nova senha"
          autoComplete="new-password"
          minLength={TAMANHO_MINIMO_DA_SENHA}
          ajuda={REGRA_DA_SENHA}
          erro={estado.erros?.senha}
        />
        <CampoSenha
          id="nova-senha-repetir"
          name="repetir"
          rotulo="Repita a nova senha"
          autoComplete="new-password"
          erro={estado.erros?.repetir}
        />
        <AvisoDeErro texto={estado.erro} />
        <Botao type="submit" disabled={enviando} className="w-full">
          {enviando ? "Salvando…" : "Salvar e entrar"}
        </Botao>
      </form>
    </>
  );
}
