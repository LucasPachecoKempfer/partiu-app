"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { ESTILO_CAMPO, ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";

/** Peças comuns aos cartões de conta (prancha 02, telas 12 e 13). */

export function TituloDaConta({ titulo, subtitulo }: { titulo: string; subtitulo: string }) {
  return (
    <div className="mt-6 mb-7">
      <h1 className="text-titulo-secao">{titulo}</h1>
      <p className="mt-1.5 text-texto-suave">{subtitulo}</p>
    </div>
  );
}

/** Erro do pedido inteiro (senha errada, limite de tentativas), acima do botão. */
export function AvisoDeErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
      {texto}
    </p>
  );
}

type PropsDoCampo = {
  id: string;
  rotulo: string;
  erro?: string;
  /** Uma linha de ajuda embaixo do campo, como a regra da senha. Some quando há erro. */
  ajuda?: string;
  /** Um botão dentro do campo, à direita (o "Mostrar" da senha). */
  acessorio?: ReactNode;
} & Omit<ComponentProps<"input">, "id" | "className">;

/** Rótulo, campo e o erro (ou a ajuda) embaixo, ligados para o leitor de tela. */
export function CampoDaConta({ id, rotulo, erro, ajuda, acessorio, ...campo }: PropsDoCampo) {
  const idDoErro = `${id}-erro`;
  const idDaAjuda = `${id}-ajuda`;
  const mostraAjuda = Boolean(ajuda) && !erro;
  return (
    <div>
      <label htmlFor={id} className={ESTILO_TITULO_PERGUNTA}>
        {rotulo}
      </label>
      <div className="relative">
        <input
          id={id}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? idDoErro : mostraAjuda ? idDaAjuda : undefined}
          className={acessorio ? `${ESTILO_CAMPO} pr-28` : ESTILO_CAMPO}
          {...campo}
        />
        {acessorio}
      </div>
      <MensagemDeErro id={idDoErro} texto={erro} />
      {mostraAjuda && (
        <p id={idDaAjuda} className="mt-2 text-menor text-texto-suave">
          {ajuda}
        </p>
      )}
    </div>
  );
}

/** Campo de senha com "Mostrar" dentro, como na prancha 02. */
export function CampoSenha(props: Omit<PropsDoCampo, "type" | "acessorio">) {
  const [visivel, setVisivel] = useState(false);
  const botaoMostrar = (
    <button
      type="button"
      onClick={() => setVisivel(!visivel)}
      aria-pressed={visivel}
      aria-controls={props.id}
      className="absolute inset-y-0 right-0 px-4 font-semibold text-mar hover:underline"
    >
      {visivel ? "Esconder" : "Mostrar"}
    </button>
  );
  return <CampoDaConta {...props} type={visivel ? "text" : "password"} acessorio={botaoMostrar} />;
}

/** A linha "ou" entre o botão principal e a outra saída. */
export function Separador() {
  return (
    <div className="flex items-center gap-3 text-menor text-texto-suave" aria-hidden="true">
      <span className="h-px flex-1 bg-borda" />
      ou
      <span className="h-px flex-1 bg-borda" />
    </div>
  );
}
