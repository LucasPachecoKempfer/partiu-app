"use client";

import type { MotivoDoErroAoAbrir } from "@/repositorio/erros";
import { Botao } from "./Botao";

const TEXTO: Record<MotivoDoErroAoAbrir, { titulo: string; explicacao: string }> = {
  armazenamento_bloqueado: {
    titulo: "Não deu para abrir o plano salvo",
    explicacao:
      "Sem conta, o plano fica guardado neste navegador. Em janela anônima ou com o armazenamento " +
      "do site bloqueado, ele não consegue abrir. Tente numa janela normal.",
  },
  outra_aba: {
    titulo: "O plano está ocupado em outra aba",
    explicacao: "Feche as outras abas do Partiu e recarregue esta página.",
  },
  versao_mais_nova: {
    titulo: "Esta página está desatualizada",
    explicacao: "O plano foi salvo por uma versão mais nova do Partiu. Recarregue a página para abrir.",
  },
  servidor: {
    titulo: "Não deu para abrir o plano da sua conta",
    explicacao: "O plano continua guardado na sua conta. Confira a internet e recarregue a página.",
  },
  desconhecido: {
    titulo: "Não deu para abrir o plano salvo",
    explicacao: "Algo deu errado ao ler o plano neste navegador. Recarregue a página para tentar de novo.",
  },
};

/**
 * Quando a leitura do plano salvo falha. Cada motivo tem sua saída (motivoDoErro); o erro de
 * verdade fica no console. Recarregar resolve os casos passageiros: outra aba que já fechou,
 * a versão nova do site, uma falha que não se repete.
 */
export function ErroAoAbrirPlano({ motivo }: { motivo: MotivoDoErroAoAbrir }) {
  const { titulo, explicacao } = TEXTO[motivo];
  return (
    <section role="alert" className="mx-auto mt-16 max-w-md text-center">
      <h1 className="text-titulo-secao">{titulo}</h1>
      <p className="mt-2 text-texto-suave">{explicacao}</p>
      <Botao className="mt-6" onClick={() => window.location.reload()}>
        Recarregar
      </Botao>
    </section>
  );
}
