"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from "react";
import { BotaoAncora } from "@/componentes/Botao";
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

/**
 * Aviso de erro em coral: o erro do pedido inteiro (senha errada, limite de tentativas), acima do
 * botão, e o de cookies bloqueados, no topo do cartão.
 */
export function AvisoDeErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
      {texto}
    </p>
  );
}

/**
 * Aviso de que o navegador está bloqueando os cookies do Partiu. Sem eles, a sessão da conta e a
 * escolha "Usar sem conta" não ficam guardadas, e a pessoa volta para Entrar sem entender por quê.
 * `paraQue` completa "que são necessários…": "para entrar na conta ou usar sem conta". Só o
 * navegador sabe se os cookies estão bloqueados, então no servidor e na primeira renderização o
 * aviso não aparece.
 */
export function AvisoDeCookiesBloqueados({ paraQue }: { paraQue: string }) {
  const bloqueados = useSyncExternalStore(nadaParaAssinar, () => !navigator.cookieEnabled, () => false);
  if (!bloqueados) return null;
  return (
    <div className="-mt-2 mb-5">
      <AvisoDeErro
        texto={`Este navegador está bloqueando os cookies do Partiu, que são necessários ${paraQue}. Libere os cookies deste site nas configurações do navegador e recarregue a página.`}
      />
    </div>
  );
}

// O navegador não avisa quando a pessoa libera os cookies: o aviso some ao recarregar a página.
function nadaParaAssinar() {
  return () => {};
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

/**
 * "Continuar com Google", com o G colorido que o Google pede nos botões de entrar. A página do
 * Google pode demorar a abrir; até lá, o botão diz que está abrindo.
 */
export function BotaoDoGoogle() {
  const [abrindo, setAbrindo] = useState(false);

  // Quem volta do Google pelo Voltar do navegador pode ver a página como ela estava guardada, ainda
  // com "Abrindo o Google…". Nesse caso (evento.persisted), o botão volta a dizer "Continuar com Google".
  useEffect(() => {
    function aoVoltar(evento: PageTransitionEvent) {
      if (evento.persisted) setAbrindo(false);
    }
    window.addEventListener("pageshow", aoVoltar);
    return () => window.removeEventListener("pageshow", aoVoltar);
  }, []);

  // Com Ctrl, Shift ou Cmd, o Google abre em outra aba ou janela e esta fica onde está: o botão
  // ficaria dizendo "Abrindo o Google…" para sempre.
  function aoClicar(evento: MouseEvent<HTMLAnchorElement>) {
    const abreEmOutraAba =
      evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey;
    if (!abreEmOutraAba) setAbrindo(true);
  }

  return (
    <BotaoAncora href="/entrar/google" variante="secundario" className="w-full" onClick={aoClicar}>
      <LogoDoGoogle />
      {abrindo ? "Abrindo o Google…" : "Continuar com Google"}
    </BotaoAncora>
  );
}

function LogoDoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
