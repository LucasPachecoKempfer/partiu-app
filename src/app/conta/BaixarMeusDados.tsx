"use client";

import { useState } from "react";
import { Botao } from "@/componentes/Botao";
import { baixarMeusDados } from "@/servidor/acoes/minha-conta";

/** Pede os dados ao servidor e salva como um arquivo JSON no computador da pessoa. */
export function BaixarMeusDados() {
  const [baixando, setBaixando] = useState(false);
  const [falhou, setFalhou] = useState(false);

  async function baixar() {
    setBaixando(true);
    setFalhou(false);
    const resultado = await baixarMeusDados();
    setBaixando(false);
    if (!resultado.ok) {
      setFalhou(true);
      return;
    }
    salvarArquivo(`partiu-meus-dados-${dataDeHoje()}.json`, resultado.dados);
  }

  return (
    <>
      <Botao variante="secundario" onClick={baixar} disabled={baixando}>
        {baixando ? "Preparando o arquivo…" : "Baixar meus dados"}
      </Botao>
      {falhou && (
        <p role="alert" className="text-menor font-semibold text-coral-texto">
          Não deu para preparar o arquivo agora. Tente de novo.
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
  URL.revokeObjectURL(endereco);
}
