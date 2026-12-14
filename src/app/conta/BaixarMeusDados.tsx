"use client";

import { useState } from "react";
import { Botao } from "@/componentes/Botao";
import { baixarMeusDados } from "@/servidor/acoes/minha-conta";
import { pedirAoServidor, tratarAFalha } from "./resposta-do-servidor";

const FALHOU = "Não deu para preparar o arquivo agora. Tente de novo.";

/**
 * Quanto tempo o endereço do arquivo fica valendo depois do clique. O Safari começa o download
 * depois do clique, e não durante: liberar o endereço na hora cancelava o arquivo.
 */
const ESPERA_PARA_LIBERAR_EM_MS = 60_000;

/** Pede os dados ao servidor e salva como um arquivo JSON no computador da pessoa. */
export function BaixarMeusDados() {
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function baixar() {
    setBaixando(true);
    setErro(null);
    const resultado = await pedirAoServidor(() => baixarMeusDados());
    setBaixando(false);
    if (resultado?.ok) salvarArquivo(`partiu-meus-dados-${dataDeHoje()}.json`, resultado.dados);
    else setErro(tratarAFalha(resultado, FALHOU));
  }

  return (
    <>
      <Botao variante="secundario" onClick={baixar} disabled={baixando}>
        {baixando ? "Preparando o arquivo…" : "Baixar meus dados"}
      </Botao>
      {erro && (
        <p role="alert" className="text-menor font-semibold text-coral-texto">
          {erro}
        </p>
      )}
    </>
  );
}

/** "2026-12-13", no relógio de quem baixa (toISOString daria o dia em UTC, que à noite já é amanhã). */
function dataDeHoje(): string {
  const hoje = new Date();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");
  return `${hoje.getFullYear()}-${mes}-${dia}`;
}

/** O navegador baixa o arquivo montado aqui mesmo: nada sai do computador além do pedido. */
function salvarArquivo(nome: string, conteudo: unknown) {
  const arquivo = new Blob([JSON.stringify(conteudo, null, 2)], { type: "application/json" });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), ESPERA_PARA_LIBERAR_EM_MS);
}
