"use client";

import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Botao } from "@/componentes/Botao";
import { CAMPO_DO_CAPTCHA } from "@/esquemas/conta";
import { AvisoDeErro } from "./pecas";

/**
 * O CAPTCHA de Entrar, Criar conta, Esqueci minha senha e dos reenvios do link: o Turnstile, da
 * Cloudflare (decidido pelo Lucas em 13/12/2026). Quase sempre ele confere sozinho, sem aparecer;
 * a caixinha só se mostra quando a Cloudflare quer que a pessoa marque algo. O token vai num campo
 * escondido do formulário e quem confere é o Supabase Auth, com a chave secreta guardada lá.
 * Cada token vale uma vez só e por 5 minutos: depois de cada resposta do servidor, a caixinha
 * pede outro.
 */

const ENDERECO_DO_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const MENSAGEM_DE_FALHA = "Não deu para carregar a conferência de segurança. Confira a internet e recarregue a página.";

/** O pedaço da API do Turnstile (window.turnstile) que o Partiu usa. */
type Turnstile = {
  render(caixa: HTMLElement, opcoes: Record<string, unknown>): string;
  reset(idDaCaixinha: string): void;
  remove(idDaCaixinha: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** A chave de site vem do servidor (TURNSTILE_SITE_KEY), pelo layout das telas de conta. */
const ChaveDoCaptcha = createContext<string | undefined>(undefined);

export function ProvedorDoCaptcha({ chave, children }: { chave: string | undefined; children: ReactNode }) {
  return <ChaveDoCaptcha value={chave}>{children}</ChaveDoCaptcha>;
}

type PropsDoBotao = ComponentProps<typeof Botao> & {
  /** Muda a cada resposta do servidor (o estado do useActionState): o token gasto é trocado por outro. */
  renovarCom: unknown;
};

/**
 * O botão de mandar do formulário, com a caixinha do CAPTCHA logo acima. Fica desligado até a
 * conferência terminar, para o pedido não sair sem token. Sem a chave de site, é um botão comum.
 */
export function BotaoComCaptcha({ renovarCom, disabled, ...botao }: PropsDoBotao) {
  const [captchaPronto, setCaptchaPronto] = useState(false);
  return (
    // Um bloco, e não parte da grade do formulário: a caixinha escondida não ganha o espaço entre os campos.
    <div>
      <CaixinhaDoCaptcha renovarCom={renovarCom} aoMudar={setCaptchaPronto} />
      <Botao type="submit" disabled={disabled || !captchaPronto} {...botao} />
    </div>
  );
}

type PropsDaCaixinha = {
  renovarCom: unknown;
  /** Verdadeiro quando há um token pronto para mandar; falso quando ele venceu ou foi gasto. */
  aoMudar: (pronto: boolean) => void;
};

function CaixinhaDoCaptcha({ renovarCom, aoMudar }: PropsDaCaixinha) {
  const chave = use(ChaveDoCaptcha);
  const caixa = useRef<HTMLDivElement>(null);
  const idDaCaixinha = useRef<string | undefined>(undefined);
  const [falhou, setFalhou] = useState(false);
  /** A Cloudflare pediu para a pessoa marcar algo: a caixinha aparece e ganha espaço embaixo. */
  const [aMostra, setAMostra] = useState(false);
  const avisar = useEffectEvent(aoMudar);

  useEffect(() => {
    // Sem a chave, as telas seguem sem CAPTCHA (ambiente sem o Turnstile configurado).
    if (!chave) {
      avisar(true);
      return;
    }
    let montada = true;
    carregarTurnstile()
      .then((turnstile) => {
        if (!montada || !caixa.current) return;
        idDaCaixinha.current = turnstile.render(caixa.current, {
          sitekey: chave,
          "response-field-name": CAMPO_DO_CAPTCHA,
          language: "pt-br",
          theme: "light",
          size: "flexible",
          appearance: "interaction-only",
          callback: () => {
            setFalhou(false);
            avisar(true);
          },
          // Venceu (5 minutos): o próprio Turnstile pede outro, e até lá não dá para mandar.
          "expired-callback": () => avisar(false),
          "error-callback": () => {
            setFalhou(true);
            avisar(false);
          },
          // Depois de marcada, a caixinha continua à vista com o "Sucesso", então o espaço fica.
          "before-interactive-callback": () => setAMostra(true),
        });
      })
      .catch(() => {
        if (montada) setFalhou(true);
      });
    return () => {
      montada = false;
      if (idDaCaixinha.current) window.turnstile?.remove(idDaCaixinha.current);
      idDaCaixinha.current = undefined;
    };
  }, [chave]);

  // Cada resposta do servidor gastou o token: pede outro. Na primeira vez a caixinha nem existe ainda.
  useEffect(() => {
    if (!idDaCaixinha.current) return;
    avisar(false);
    window.turnstile?.reset(idDaCaixinha.current);
  }, [renovarCom]);

  if (!chave) return null;
  return (
    <>
      <div ref={caixa} className={aMostra ? "mb-4" : undefined} />
      {falhou && (
        <div className="mb-4">
          <AvisoDeErro texto={MENSAGEM_DE_FALHA} />
        </div>
      )}
    </>
  );
}

let carregamento: Promise<Turnstile> | undefined;

/**
 * Carrega o script do Turnstile uma vez só, para todas as caixinhas. Quem o insere é o nosso código,
 * que tem o nonce da CSP: com 'strict-dynamic', é isso que deixa o script da Cloudflare rodar.
 * Se falhar, a próxima caixinha tenta de novo.
 */
function carregarTurnstile(): Promise<Turnstile> {
  carregamento ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = ENDERECO_DO_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile ausente")));
    script.onerror = () => reject(new Error("Turnstile não carregou"));
    document.head.append(script);
  }).catch((erro: unknown) => {
    carregamento = undefined;
    throw erro;
  });
  return carregamento;
}
