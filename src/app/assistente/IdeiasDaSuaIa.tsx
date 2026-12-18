"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Botao } from "@/componentes/Botao";
import { Gaveta } from "@/componentes/Gaveta";
import { Icone } from "@/componentes/Icone";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { novoId } from "@/dominio/ids";
import {
  atividadeDaIdeia,
  ideiaAindaCabe,
  lerRespostaDaSuaIa,
  pedidoParaSuaIa,
  TAMANHO_MAXIMO_DA_RESPOSTA,
  type IdeiaColada,
  type LeituraDaResposta,
} from "@/dominio/ideias-da-sua-ia";
import { ROTULO_CATEGORIA } from "@/dominio/tipos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";

type Props = {
  plano: PlanoCarregado;
  agora: Date;
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>;
  aoDesfazerAdicionar: (ids: string[]) => void;
};

/**
 * O experimento "Pedir ideias à sua IA" (docs/plano-etapa-3.md): o botão do rodapé do assistente
 * e a gaveta com os três passos. Tudo fica aqui, para o experimento sair sem deixar rastro se
 * ninguém usar. O Desfazer fica em cada ideia, dentro da gaveta: o aviso de sempre ficaria
 * escondido atrás dela.
 */
export function IdeiasDaSuaIa(props: Props) {
  const [aberta, setAberta] = useState(false);
  // Cada abertura recomeça do passo 1, com o pedido montado com o plano de agora.
  const [aberturas, setAberturas] = useState(0);

  function abrir() {
    setAberturas((anteriores) => anteriores + 1);
    setAberta(true);
  }

  return (
    <>
      <button type="button" onClick={abrir} className="font-semibold text-mar hover:underline">
        Pedir ideias à sua IA
      </button>
      <Gaveta aberta={aberta} aoFechar={() => setAberta(false)} titulo="Pedir ideias à sua IA">
        {aberta && <PassosDaGaveta key={aberturas} {...props} />}
      </Gaveta>
    </>
  );
}

function PassosDaGaveta({ plano, agora, aoAdicionar, aoDesfazerAdicionar }: Props) {
  const contexto = { viagem: plano.viagem, atividades: plano.atividades, bloqueados: plano.bloqueados, agora };
  const [pedido] = useState(() => pedidoParaSuaIa(contexto));
  const [leitura, setLeitura] = useState<LeituraDaResposta | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <p className="text-corpo text-texto-suave">
        Um teste: use a IA que você já tem para ter ideias de programas. Nada sai do Partiu sem você copiar.
      </p>
      <ol className="flex flex-col gap-6">
        <Passo numero={1} titulo="Copie o pedido">
          <CopiarPedido pedido={pedido} />
        </Passo>
        <Passo numero={2} titulo="Cole na sua IA">
          <p className="text-corpo text-texto-suave">
            Serve qualquer uma, como ChatGPT, Claude ou Gemini. A conversa fica na sua conta de lá, e o Partiu não vê
            nada dela.
          </p>
        </Passo>
        <Passo numero={3} titulo="Cole a resposta aqui">
          <ColarResposta aoLer={(texto) => setLeitura(lerRespostaDaSuaIa(texto, contexto))} />
        </Passo>
      </ol>
      {leitura && (
        <ResultadoDaLeitura
          leitura={leitura}
          plano={plano}
          agora={agora}
          aoAdicionar={aoAdicionar}
          aoDesfazerAdicionar={aoDesfazerAdicionar}
        />
      )}
    </div>
  );
}

/** Os passos são uma sequência de verdade: o número diz a ordem. */
function Passo({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-mar-claro font-semibold text-mar">
        {numero}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 className="text-titulo-cartao">
          <span className="sr-only">Passo {numero}: </span>
          {titulo}
        </h3>
        {children}
      </div>
    </li>
  );
}

function CopiarPedido({ pedido }: { pedido: string }) {
  const caixa = useRef<HTMLTextAreaElement>(null);
  const [situacao, setSituacao] = useState<"parado" | "copiado" | "copie_a_mao">("parado");

  // Fora do HTTPS (o celular pelo IP da rede de casa) o navegador não deixa copiar: o texto
  // fica selecionado, para a pessoa copiar com o dedo ou com Ctrl+C.
  async function copiar() {
    try {
      await navigator.clipboard.writeText(pedido);
      setSituacao("copiado");
    } catch {
      caixa.current?.select();
      setSituacao("copie_a_mao");
    }
  }

  return (
    <>
      <textarea
        ref={caixa}
        readOnly
        value={pedido}
        rows={7}
        aria-label="O pedido para a sua IA"
        className="w-full resize-none rounded-cartao border-[1.5px] border-borda bg-fundo px-4 py-3 text-menor text-texto"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Botao variante="secundario" compacto onClick={copiar} data-foco-inicial>
          {situacao === "copiado" && <Icone nome="ok" tamanho={18} />}
          {situacao === "copiado" ? "Copiado" : "Copiar o pedido"}
        </Botao>
        <p role="status" className="text-menor text-texto-suave">
          {situacao === "copie_a_mao" && "O navegador não deixou copiar. O texto ficou selecionado: copie com Ctrl+C."}
        </p>
      </div>
    </>
  );
}

function ColarResposta({ aoLer }: { aoLer: (texto: string) => void }) {
  const [texto, setTexto] = useState("");
  const idDaDica = useId();

  function ler(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    aoLer(texto);
  }

  return (
    <form onSubmit={ler} className="flex flex-col gap-3">
      <textarea
        value={texto}
        onChange={(evento) => setTexto(evento.target.value)}
        rows={6}
        maxLength={TAMANHO_MAXIMO_DA_RESPOSTA}
        aria-label="A resposta da sua IA"
        aria-describedby={idDaDica}
        placeholder="2026-12-18 | tarde | cultura | Nome do programa | Lugar"
        className="w-full resize-y rounded-cartao border-[1.5px] border-borda bg-cartao px-4 py-3 text-menor text-texto placeholder:text-texto-suave focus:border-mar focus:outline-none"
      />
      <p id={idDaDica} className="text-menor text-texto-suave">
        Uma ideia por linha, no formato do pedido. O que não estiver nele fica de fora.
      </p>
      <Botao type="submit" compacto disabled={!texto.trim()} className="self-start">
        Ler as ideias
      </Botao>
    </form>
  );
}

function ResultadoDaLeitura({
  leitura,
  ...props
}: { leitura: LeituraDaResposta } & Props) {
  if (leitura.tipo === "grande_demais") {
    return <Aviso>A resposta é grande demais. Cole só as linhas das ideias.</Aviso>;
  }
  if (leitura.tipo === "vazia") {
    return <Aviso>Não achei nenhuma linha no formato do pedido. Confira se colou a resposta inteira.</Aviso>;
  }
  const { ideias, descartadas } = leitura;
  return (
    <section aria-label="Ideias da sua IA" className="flex flex-col gap-4 border-t border-borda pt-5">
      <h3 className="text-titulo-cartao" aria-live="polite">
        {ideias.length === 0 ? "Nenhuma ideia deu para usar" : ideias.length === 1 ? "Uma ideia" : `${ideias.length} ideias`}
      </h3>
      {ideias.length > 0 && (
        <ul className="overflow-hidden rounded-cartao border border-borda">
          {ideias.map((ideia) => (
            <LinhaDaIdeia key={ideia.linha} ideia={ideia} {...props} />
          ))}
        </ul>
      )}
      {descartadas.length > 0 && (
        <details className="text-menor text-texto-suave">
          <summary className="cursor-pointer font-semibold">
            {descartadas.length === 1 ? "Uma linha ficou de fora" : `${descartadas.length} linhas ficaram de fora`}
          </summary>
          <ul className="mt-2 flex flex-col gap-2">
            {descartadas.map((descartada) => (
              <li key={descartada.linha}>
                <span className="font-semibold">Linha {descartada.linha}:</span> {descartada.motivo}
                <span className="block break-words opacity-80">{descartada.trecho}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
      {children}
    </p>
  );
}

/** Uma ideia com Adicionar. Depois do toque, mostra que entrou, com Desfazer ali mesmo. */
function LinhaDaIdeia({ ideia, plano, agora, aoAdicionar, aoDesfazerAdicionar }: { ideia: IdeiaColada } & Props) {
  const [salvas, setSalvas] = useState<string[]>([]);
  const [ocupada, setOcupada] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const lugar = { data: ideia.data, turno: ideia.turno };
  // Lido do plano: se a atividade sumiu (Desfazer em outro lugar), a linha volta ao Adicionar.
  const entrou = salvas.length > 0 && plano.atividades.some((atividade) => salvas.includes(atividade.id) && !atividade.apagado_em);

  async function adicionar() {
    setErro(null);
    const contexto = { viagem: plano.viagem, atividades: plano.atividades, bloqueados: plano.bloqueados, agora };
    if (!ideiaAindaCabe(ideia, contexto)) {
      setErro("Este turno não está mais livre.");
      return;
    }
    const nova = atividadeDaIdeia(ideia, { id: novoId(), viagemId: plano.viagem.id, ordem: proximaOrdem(plano.atividades, lugar) });
    setOcupada(true);
    try {
      const gravadas = await aoAdicionar([nova]);
      setSalvas(gravadas.map((atividade) => atividade.id));
    } catch (falha) {
      console.error("Não deu para adicionar a ideia da IA da pessoa", falha);
      setErro("Não deu para adicionar agora. Tente de novo.");
    } finally {
      setOcupada(false);
    }
  }

  function desfazer() {
    aoDesfazerAdicionar(salvas);
    setSalvas([]);
  }

  const detalhes = [fraseDoLugar(lugar), ideia.local, ROTULO_CATEGORIA[ideia.categoria]].filter(Boolean).join(". ");
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-borda px-4 py-3 last:border-b-0 ${entrou ? "bg-mar-claro" : ""}`}>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold break-words">{ideia.titulo}</p>
        <p className="text-menor text-texto-suave first-letter:uppercase">{detalhes}.</p>
        {erro && <p className="text-menor font-semibold text-coral-texto">{erro}</p>}
      </div>
      {entrou ? (
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-mar">
            <Icone nome="ok" tamanho={18} />
            Adicionado
          </span>
          <Botao variante="texto" compacto onClick={desfazer}>
            Desfazer
          </Botao>
        </div>
      ) : (
        <Botao compacto onClick={adicionar} disabled={ocupada} aria-label={`Adicionar ${ideia.titulo}`}>
          <Icone nome="mais" tamanho={18} />
          Adicionar
        </Botao>
      )}
    </li>
  );
}
