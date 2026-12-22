"use client";

import { useState, useSyncExternalStore } from "react";
import {
  assinarSituacaoDoPlano,
  levarAgora,
  situacaoDoPlanoNoNavegador,
  type SituacaoDoPlanoNoNavegador,
} from "@/repositorio/migracao/antes-de-ler";
import { Botao } from "./Botao";

const TEXTOS: Record<NonNullable<SituacaoDoPlanoNoNavegador>, { mensagem: string; botao: string }> = {
  ficou_no_navegador: {
    mensagem: "O plano feito neste navegador sem conta continua guardado só aqui.",
    botao: "Levar para a conta",
  },
  falhou: {
    mensagem: "Não deu para levar o plano deste navegador para a sua conta. Ele continua guardado aqui.",
    botao: "Tentar de novo",
  },
  // Pode nem haver plano, então o texto não promete um. Os casos comuns: outra aba do Partiu
  // segurando o banco, ou esta aba é de uma versão antiga do site. Recarregar resolve os dois,
  // com as outras abas fechadas.
  nao_deu_para_ler: {
    mensagem:
      "Não deu para conferir se este navegador guarda um plano feito sem conta. Feche as outras abas do Partiu e recarregue a página.",
    botao: "Recarregar a página",
  },
};

/**
 * Embaixo da navbar de quem tem conta, quando o plano deste navegador não foi para a conta: a
 * pessoa disse "Agora não" na pergunta, a migração falhou, ou não deu para ler este navegador. Sem ele, a conta abriria vazia e o
 * plano pareceria perdido. Levar dá certo e a página recarrega com o plano na conta.
 */
export function AvisoDoPlanoNoNavegador() {
  const situacao = useSyncExternalStore(assinarSituacaoDoPlano, situacaoDoPlanoNoNavegador, () => null);
  const [levando, setLevando] = useState(false);
  if (!situacao) return null;

  async function levar() {
    if (situacao === "nao_deu_para_ler") {
      window.location.reload();
      return;
    }
    setLevando(true);
    await levarAgora();
    setLevando(false);
  }

  const { mensagem, botao } = TEXTOS[situacao];
  return (
    // Baixo como o "Você está sem conta", para o Cronograma de uma semana cheia caber nos 960 px.
    <aside aria-label="Plano deste navegador" className="largura-da-pagina mt-3">
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-cartao border border-borda bg-cartao px-5 py-3 sm:py-2 sm:pr-2"
      >
        <p>{mensagem}</p>
        <Botao variante="secundario" compacto onClick={levar} disabled={levando}>
          {levando ? "Levando…" : botao}
        </Botao>
      </div>
    </aside>
  );
}
