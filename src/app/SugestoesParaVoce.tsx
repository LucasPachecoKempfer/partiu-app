import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState } from "react";
import { ROTULO_FAIXA_DE_PRECO } from "@/catalogo/esquema";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { Etiqueta } from "@/componentes/Etiqueta";
import { focoSePerdeu, foiOUltimoToque, marcarToque } from "@/componentes/foco";
import { Icone } from "@/componentes/Icone";
import { fraseDaSugestao, idDaSugestao, quandoDaSugestao } from "@/dominio/sugestoes";
import { ROTULO_CATEGORIA, ROTULO_TURNO, type Categoria } from "@/dominio/tipos";
// Fotos provisórias, as do próprio protótipo, uma por categoria (decidido pelo Lucas em
// 11/12/2026), até o catálogo de Destinos trazer uma foto de verdade por lugar (etapa 4).
import fotoDaCasa from "@/imagens/casa-provisoria.jpg";
import fotoDaCidade from "@/imagens/cidade-provisoria.jpg";
import fotoDoInterior from "@/imagens/interior-provisoria.jpg";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import fotoDaSerra from "@/imagens/serra-provisoria.jpg";
import { comecandoPor, DESTAQUE_INICIAL, destaqueAoLado, posicaoDoDestaque } from "./sugestao-em-destaque";
import type { SugestaoNaTela } from "./useSugestoesParaVoce";

const FOTO_DA_CATEGORIA: Record<Categoria, StaticImageData> = {
  ar_livre: fotoDaSerra,
  cultura: fotoDaCidade,
  comida_festa: fotoDoInterior,
  descanso: fotoDaCasa,
};

function fotoDa(categoria: Categoria | null): StaticImageData {
  return categoria ? FOTO_DA_CATEGORIA[categoria] : fotoDaPraia;
}

/** O que os cartões mostram, venha a sugestão de uma atividade da pessoa ou do catálogo. */
function noCartao(sugestao: SugestaoNaTela) {
  if (sugestao.origem === "catalogo") {
    const { programa } = sugestao;
    return {
      titulo: programa.titulo,
      categoria: programa.categoria,
      preco: ROTULO_FAIXA_DE_PRECO[programa.preco],
      aoArLivre: programa.ao_ar_livre,
    };
  }
  const { atividade } = sugestao;
  return {
    titulo: atividade.titulo,
    categoria: atividade.categoria ?? null,
    preco: atividade.preco ?? null,
    aoArLivre: atividade.ao_ar_livre,
  };
}

/**
 * Como no protótipo: a sugestão grande e três menores; o resto aparece no "Mostrar mais".
 * De 1024 a 1279 px a lateral é estreita, os títulos quebram linha e só cabem duas menores na
 * altura da janela: a terceira fica escondida (por CSS) até o "Mostrar mais".
 */
const QUANTAS_MENORES = 3;
const ESCONDIDA_NA_LATERAL_ESTREITA = "lg:max-xl:hidden";

type AcoesDaSugestao = {
  aoAdicionar: (sugestao: SugestaoNaTela) => void;
  aoDispensar: (sugestao: SugestaoNaTela) => void;
  /** Uma gravação ainda não voltou: o Adicionar espera. */
  gravando: boolean;
};

/**
 * Coluna da direita do Início (prancha 03): o que cabe nos turnos livres, com Agora não e
 * Adicionar, e setas para passar as sugestões pelo cartão grande. Com poucas sugestões, o espaço
 * que sobra convida a guardar ideias no Se der tempo.
 */
export function SugestoesParaVoce({
  sugestoes,
  aoAdicionar,
  aoDispensar,
  gravando,
  aoGuardarIdeia,
}: { sugestoes: SugestaoNaTela[]; aoGuardarIdeia: () => void } & AcoesDaSugestao) {
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [destaque, setDestaque] = useState(DESTAQUE_INICIAL);
  const ids = sugestoes.map(idDaSugestao);
  const posicao = posicaoDoDestaque(ids, destaque);
  const [primeira, ...outras] = comecandoPor(sugestoes, posicao);
  const menores = mostrarTodas ? outras : outras.slice(0, QUANTAS_MENORES);
  const acoes = { aoAdicionar, aoDispensar, gravando };
  const { coluna, titulo } = useFocoNoTituloQuandoUmCartaoSome(ids);
  const sobramNaLateralLarga = outras.length > QUANTAS_MENORES;
  const sobramNaLateralEstreita = outras.length > QUANTAS_MENORES - 1;
  // O convite ocupa o lugar de uma menor e some quando a coluna enche, que na lateral
  // estreita é uma menor antes.
  const sobraEspacoNaLateralLarga = primeira !== undefined && outras.length < QUANTAS_MENORES;
  const sobraEspacoNaLateralEstreita = outras.length < QUANTAS_MENORES - 1;

  return (
    <aside
      ref={coluna}
      onClickCapture={(evento) => marcarToque(evento.currentTarget)}
      aria-labelledby="titulo-das-sugestoes"
      className="flex flex-col gap-3"
    >
      <div className="mb-0.5 flex min-h-9 items-center justify-between gap-3">
        <h2 id="titulo-das-sugestoes" ref={titulo} tabIndex={-1} className="text-titulo-secao">
          Sugestões para você
        </h2>
        {sugestoes.length === 1 && <span className="text-menor text-texto-suave">1 sugestão</span>}
        {sugestoes.length > 1 && (
          <SetasDasSugestoes
            posicao={posicao}
            total={sugestoes.length}
            aoAndar={(passo) => setDestaque(destaqueAoLado(ids, posicao, passo))}
          />
        )}
      </div>

      {primeira ? (
        <SugestaoGrande sugestao={primeira} {...acoes} />
      ) : (
        <SemSugestoes aoGuardarIdeia={aoGuardarIdeia} />
      )}

      {menores.length > 0 && (
        <ul className="grid gap-3">
          {menores.map((sugestao, posicao) => (
            <li
              key={idDaSugestao(sugestao)}
              className={!mostrarTodas && posicao === QUANTAS_MENORES - 1 ? ESCONDIDA_NA_LATERAL_ESTREITA : undefined}
            >
              <SugestaoMenor sugestao={sugestao} {...acoes} />
            </li>
          ))}
        </ul>
      )}

      {/* Com só três menores, o botão aparece apenas na lateral estreita, que esconde a terceira. */}
      {!mostrarTodas && sobramNaLateralEstreita && (
        <div className={sobramNaLateralLarga ? "" : "hidden lg:max-xl:block"}>
          <Botao variante="texto" compacto className="-ml-2" onClick={() => setMostrarTodas(true)}>
            Mostrar mais sugestões
          </Botao>
        </div>
      )}

      {sobraEspacoNaLateralLarga && (
        <div className={sobraEspacoNaLateralEstreita ? "" : ESCONDIDA_NA_LATERAL_ESTREITA}>
          <ConviteParaGuardarIdeias aoGuardarIdeia={aoGuardarIdeia} />
        </div>
      )}
    </aside>
  );
}

/**
 * Depois de Adicionar ou Agora não, o cartão tocado sai da lista e o foco iria para o topo da
 * página. Ele vai para o título da coluna, de onde a pessoa segue para as próximas sugestões.
 * Só quando o toque foi nesta coluna: um Adicionar ou Agora não no assistente também tira cartões.
 */
function useFocoNoTituloQuandoUmCartaoSome(ids: readonly string[]) {
  const coluna = useRef<HTMLElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const chave = ids.join(" ");
  const chaveAntes = useRef(chave);
  useEffect(() => {
    if (chave === chaveAntes.current) return;
    chaveAntes.current = chave;
    if (foiOUltimoToque(coluna.current) && focoSePerdeu()) titulo.current?.focus();
  }, [chave]);
  return { coluna, titulo };
}

/**
 * "‹ 2 de 8 ›", como o "1 de 8" da prancha 03: as setas trocam a sugestão do cartão grande sem
 * dispensar nenhuma, para a pessoa ver as próximas sem tocar em "Agora não".
 */
function SetasDasSugestoes({
  posicao,
  total,
  aoAndar,
}: {
  posicao: number;
  total: number;
  aoAndar: (passo: -1 | 1) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <BotaoIcone icone="voltar" rotulo="Sugestão anterior" compacto onClick={() => aoAndar(-1)} />
      {/* Lido em voz alta a cada seta, para quem não vê o cartão grande trocar. */}
      <span aria-live="polite" className="min-w-[52px] text-center text-menor tabular-nums text-texto-suave">
        {posicao + 1} de {total}
      </span>
      <BotaoIcone icone="avancar" rotulo="Próxima sugestão" compacto onClick={() => aoAndar(1)} />
    </div>
  );
}

function SugestaoGrande({ sugestao, aoAdicionar, aoDispensar, gravando }: { sugestao: SugestaoNaTela } & AcoesDaSugestao) {
  const cartao = noCartao(sugestao);
  return (
    <article className="overflow-hidden rounded-[24px] border border-borda bg-cartao">
      <div className="relative h-[176px]">
        <Image
          src={fotoDa(cartao.categoria)}
          alt=""
          fill
          sizes="(min-width: 1280px) 560px, (min-width: 1024px) 360px, 100vw"
          placeholder="blur"
          className="object-cover"
        />
      </div>
      <div className="grid gap-2 px-5 pb-5 pt-4">
        <EtiquetasDaSugestao sugestao={sugestao} />
        <h3 className="text-titulo-cartao">{cartao.titulo}</h3>
        <p className="text-texto-suave">{fraseDaSugestao(sugestao)}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2.5">
          <Botao variante="secundario" onClick={() => aoDispensar(sugestao)} aria-label={`Agora não: ${cartao.titulo}`}>
            Agora não
          </Botao>
          <Botao onClick={() => aoAdicionar(sugestao)} disabled={gravando} aria-label={`Adicionar ${cartao.titulo}`}>
            Adicionar
          </Botao>
        </div>
      </div>
    </article>
  );
}

/** "Tarde", "Ficou para trás", "De graça", "Ao ar livre": o turno, de onde veio e o que o programa tem. */
function EtiquetasDaSugestao({ sugestao }: { sugestao: SugestaoNaTela }) {
  const { lugar, origem } = sugestao;
  const cartao = noCartao(sugestao);
  const mostrarAoArLivre = cartao.aoArLivre && cartao.categoria !== "ar_livre";
  return (
    <div className="flex flex-wrap gap-1.5">
      <Etiqueta tipo="turno">{lugar.turno ? ROTULO_TURNO[lugar.turno] : "O dia todo"}</Etiqueta>
      {origem === "ficou_para_tras" && <Etiqueta tipo="atrasada">Ficou para trás</Etiqueta>}
      {cartao.preco && <Etiqueta>{cartao.preco}</Etiqueta>}
      {cartao.categoria && <Etiqueta>{ROTULO_CATEGORIA[cartao.categoria]}</Etiqueta>}
      {mostrarAoArLivre && <Etiqueta>Ao ar livre</Etiqueta>}
    </div>
  );
}

function SugestaoMenor({ sugestao, aoAdicionar, aoDispensar, gravando }: { sugestao: SugestaoNaTela } & AcoesDaSugestao) {
  const { lugar, origem } = sugestao;
  const cartao = noCartao(sugestao);
  return (
    <article className="flex items-center gap-3.5 rounded-[20px] border border-borda bg-cartao py-2.5 pl-2.5 pr-3">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-[14px]">
        <Image src={fotoDa(cartao.categoria)} alt="" fill sizes="64px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-corpo font-bold leading-snug tracking-normal">{cartao.titulo}</h3>
        <p className="text-menor text-texto-suave">
          {origem === "ficou_para_tras" && <span className="font-semibold text-coral-texto">Ficou para trás. </span>}
          {quandoDaSugestao(lugar)}
        </p>
      </div>
      <BotaoIcone icone="x" rotulo={`Agora não: ${cartao.titulo}`} onClick={() => aoDispensar(sugestao)} />
      <BotaoIcone
        icone="mais"
        rotulo={`Adicionar ${cartao.titulo}`}
        destaque
        disabled={gravando}
        onClick={() => aoAdicionar(sugestao)}
      />
    </article>
  );
}

function SemSugestoes({ aoGuardarIdeia }: { aoGuardarIdeia: () => void }) {
  return (
    <div className="grid justify-items-start gap-1.5 rounded-[24px] border border-borda bg-cartao px-5 py-5">
      <p className="font-bold">Nada para sugerir agora</p>
      <p className="text-menor text-texto-suave">
        Quando sobrar um turno livre, aparecem aqui programas do destino e o que você guardar no Se der tempo.
      </p>
      <BotaoGuardarIdeia aoGuardarIdeia={aoGuardarIdeia} />
    </div>
  );
}

/** Embaixo de uma a três sugestões (uma ou duas na lateral estreita), no lugar das menores que faltam. */
function ConviteParaGuardarIdeias({ aoGuardarIdeia }: { aoGuardarIdeia: () => void }) {
  return (
    <div className="grid justify-items-start gap-1 rounded-[20px] border border-dashed border-borda px-5 py-4">
      <p className="text-menor text-texto-suave">
        Guarde o que você quer fazer sem dia certo, e o Partiu sugere aqui quando sobrar um turno livre.
      </p>
      <BotaoGuardarIdeia aoGuardarIdeia={aoGuardarIdeia} />
    </div>
  );
}

/** Abre a gaveta Nova atividade já no Se der tempo. -ml-2 alinha o texto do botão com o do cartão. */
function BotaoGuardarIdeia({ aoGuardarIdeia }: { aoGuardarIdeia: () => void }) {
  return (
    <Botao variante="texto" compacto className="-ml-2" onClick={aoGuardarIdeia}>
      <Icone nome="mais" tamanho={18} />
      Guardar uma ideia
    </Botao>
  );
}
