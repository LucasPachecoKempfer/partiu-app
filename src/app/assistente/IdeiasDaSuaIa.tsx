"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Botao } from "@/componentes/Botao";
import { focoSePerdeu } from "@/componentes/foco";
import { Gaveta } from "@/componentes/Gaveta";
import { Icone } from "@/componentes/Icone";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { novoId } from "@/dominio/ids";
import { contaNoPlano } from "@/dominio/plano";
import {
  atividadeDaIdeia,
  chaveDaIdeia,
  ideiaAindaCabe,
  lerDeNovo,
  pedidoParaSuaIa,
  TAMANHO_MAXIMO_DO_CAMPO,
  type IdeiaColada,
  type LeituraDaResposta,
} from "@/dominio/ideias-da-sua-ia";
import { ROTULO_CATEGORIA } from "@/dominio/tipos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import { criarUmaGravacaoPorVez, type UmaGravacaoPorVez } from "../uma-gravacao-por-vez";

type Props = {
  plano: PlanoCarregado;
  agora: Date;
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>;
  /** Devolve se deu certo; se falhar, o erro também aparece na tela de trás. */
  aoDesfazerAdicionar: (ids: string[]) => Promise<boolean>;
};

/**
 * O que a gaveta guarda para as linhas: as ideias que entraram (a chave de cada uma, chaveDaIdeia,
 * e as ids salvas) e a trava de um toque por vez.
 */
type DaGaveta = {
  adicionadas: ReadonlyMap<string, string[]>;
  aoGuardar: (chave: string, ids: string[]) => void;
  umaGravacaoPorVez: UmaGravacaoPorVez["gravar"];
  gravando: boolean;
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
  // Cada leitura desenha as linhas do zero: a linha 1 de uma resposta nova não herda o
  // "Adicionado" da linha 1 da anterior.
  const [leituras, setLeituras] = useState(0);
  // O que entrou fica guardado pela ideia, não pela linha: ler de novo mantém o Desfazer.
  const [adicionadas, setAdicionadas] = useState<ReadonlyMap<string, string[]>>(() => new Map());
  // Um toque por vez (src/app/uma-gravacao-por-vez.ts): enquanto uma ideia grava, os outros botões
  // e "Ler as ideias" esperam. Ler de novo no meio desenharia a linha sem saber da gravação, e o
  // erro dela cairia numa linha que já saiu da tela.
  const [gravando, setGravando] = useState(false);
  const [trava] = useState(() => criarUmaGravacaoPorVez(setGravando));

  function ler(texto: string) {
    setLeitura(lerDeNovo(texto, contexto, adicionadas));
    setLeituras((anteriores) => anteriores + 1);
  }

  function guardar(chave: string, ids: string[]) {
    setAdicionadas((anteriores) => new Map(anteriores).set(chave, ids));
  }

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
          <ColarResposta aoLer={ler} gravando={gravando} />
        </Passo>
      </ol>
      {leitura && (
        <ResultadoDaLeitura
          key={leituras}
          leitura={leitura}
          plano={plano}
          agora={agora}
          aoAdicionar={aoAdicionar}
          aoDesfazerAdicionar={aoDesfazerAdicionar}
          adicionadas={adicionadas}
          aoGuardar={guardar}
          umaGravacaoPorVez={trava.gravar}
          gravando={gravando}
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

function ColarResposta({ aoLer, gravando }: { aoLer: (texto: string) => void; gravando: boolean }) {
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
        maxLength={TAMANHO_MAXIMO_DO_CAMPO}
        aria-label="A resposta da sua IA"
        aria-describedby={idDaDica}
        placeholder="2026-12-18 | tarde | cultura | Nome do programa | Lugar"
        className="w-full resize-y rounded-cartao border-[1.5px] border-borda bg-cartao px-4 py-3 text-menor text-texto placeholder:text-texto-suave focus:border-mar focus:outline-none"
      />
      <p id={idDaDica} className="text-menor text-texto-suave">
        Uma ideia por linha, no formato do pedido. O que não estiver nele fica de fora.
      </p>
      <Botao type="submit" compacto disabled={!texto.trim() || gravando} className="self-start">
        Ler as ideias
      </Botao>
    </form>
  );
}

function ResultadoDaLeitura({
  leitura,
  ...props
}: { leitura: LeituraDaResposta } & Props & DaGaveta) {
  // O resultado aparece longe do botão "Ler as ideias": o foco vai para o título dele, e o
  // leitor de tela lê quantas ideias vieram.
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  if (leitura.tipo === "grande_demais") {
    return <Aviso>A resposta é grande demais. Cole só as linhas das ideias.</Aviso>;
  }
  if (leitura.tipo === "vazia") {
    return <Aviso>Não achei nenhuma linha no formato do pedido. Confira se colou a resposta inteira.</Aviso>;
  }
  const { ideias, descartadas } = leitura;
  return (
    <section aria-label="Ideias da sua IA" className="flex flex-col gap-4 border-t border-borda pt-5">
      <h3 ref={titulo} tabIndex={-1} className="text-titulo-cartao">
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
function LinhaDaIdeia({
  ideia,
  plano,
  agora,
  aoAdicionar,
  aoDesfazerAdicionar,
  adicionadas,
  aoGuardar,
  umaGravacaoPorVez,
  gravando,
}: { ideia: IdeiaColada } & Props & DaGaveta) {
  const chave = chaveDaIdeia(ideia);
  const salvas = adicionadas.get(chave) ?? [];
  const guardarSalvas = (ids: string[]) => aoGuardar(chave, ids);
  const [erro, setErro] = useState<string | null>(null);
  const lugar = { data: ideia.data, turno: ideia.turno };
  // Lido do plano: se a atividade sumiu (Desfazer em outro lugar), a linha volta ao Adicionar. A
  // mesma regra de lerDeNovo, que só devolve "Adicionado" ao que ainda conta no plano.
  const entrou = plano.atividades.some((atividade) => salvas.includes(atividade.id) && contaNoPlano(atividade));
  const botao = useFocoQuandoOBotaoTroca(entrou);

  // A gaveta fica por cima do aviso "Salvando…" da página, então o botão tocado diz o que está
  // fazendo; os das outras linhas só ficam apagados.
  const [gravandoAqui, setGravandoAqui] = useState(false);
  const gravarAqui = (gravacao: () => Promise<void>) =>
    umaGravacaoPorVez(async () => {
      setGravandoAqui(true);
      try {
        await gravacao();
      } finally {
        setGravandoAqui(false);
      }
    });

  const adicionar = () =>
    gravarAqui(async () => {
      setErro(null);
      const contexto = { viagem: plano.viagem, atividades: plano.atividades, bloqueados: plano.bloqueados, agora };
      if (!ideiaAindaCabe(ideia, contexto)) {
        setErro("Este turno não está mais livre.");
        return;
      }
      const nova = atividadeDaIdeia(ideia, { id: novoId(), viagemId: plano.viagem.id, ordem: proximaOrdem(plano.atividades, lugar) });
      try {
        const gravadas = await aoAdicionar([nova]);
        guardarSalvas(gravadas.map((atividade) => atividade.id));
      } catch (falha) {
        console.error("Não deu para adicionar a ideia da IA da pessoa", falha);
        setErro("Não deu para adicionar agora. Tente de novo.");
      }
    });

  const desfazer = () =>
    gravarAqui(async () => {
      setErro(null);
      if (await aoDesfazerAdicionar(salvas)) guardarSalvas([]);
      else setErro("Não deu para desfazer agora. Tente de novo.");
    });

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
          <Botao ref={botao} variante="texto" compacto onClick={() => void desfazer()} disabled={gravando}>
            {gravandoAqui ? "Desfazendo…" : "Desfazer"}
          </Botao>
        </div>
      ) : (
        <Botao ref={botao} compacto onClick={() => void adicionar()} disabled={gravando} aria-label={`${gravandoAqui ? "Adicionando" : "Adicionar"} ${ideia.titulo}`}>
          <Icone nome="mais" tamanho={18} />
          {gravandoAqui ? "Adicionando…" : "Adicionar"}
        </Botao>
      )}
    </li>
  );
}

/**
 * Adicionar vira Desfazer, e Desfazer vira Adicionar: o botão tocado sai da tela, e o foco iria
 * para a gaveta inteira. Ele vai para o botão novo, no mesmo lugar.
 */
function useFocoQuandoOBotaoTroca(entrou: boolean) {
  const botao = useRef<HTMLButtonElement>(null);
  const entrouAntes = useRef(entrou);
  useEffect(() => {
    if (entrou === entrouAntes.current) return;
    entrouAntes.current = entrou;
    if (focoSePerdeu()) botao.current?.focus();
  }, [entrou]);
  return botao;
}
