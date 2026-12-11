import Image, { type StaticImageData } from "next/image";
import { useState } from "react";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { Etiqueta } from "@/componentes/Etiqueta";
import { fraseDaSugestao, quandoDaSugestao, type Sugestao } from "@/dominio/sugestoes";
import { ROTULO_CATEGORIA, ROTULO_TURNO, type Categoria } from "@/dominio/tipos";
import type { Atividade } from "@/repositorio/tipos";
// Fotos provisórias, as do próprio protótipo, uma por categoria (decidido pelo Lucas em
// 11/12/2026), até o catálogo de Destinos trazer uma foto de verdade por lugar (etapa 4).
import fotoDaCasa from "@/imagens/casa-provisoria.jpg";
import fotoDaCidade from "@/imagens/cidade-provisoria.jpg";
import fotoDoInterior from "@/imagens/interior-provisoria.jpg";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import fotoDaSerra from "@/imagens/serra-provisoria.jpg";

const FOTO_DA_CATEGORIA: Record<Categoria, StaticImageData> = {
  ar_livre: fotoDaSerra,
  cultura: fotoDaCidade,
  comida_festa: fotoDoInterior,
  descanso: fotoDaCasa,
};

function fotoDa(atividade: Atividade): StaticImageData {
  return atividade.categoria ? FOTO_DA_CATEGORIA[atividade.categoria] : fotoDaPraia;
}

/**
 * Como no protótipo: a sugestão grande e três menores; o resto aparece no "Mostrar mais".
 * De 1024 a 1279 px a lateral é estreita, os títulos quebram linha e só cabem duas menores na
 * altura da janela: a terceira fica escondida (por CSS) até o "Mostrar mais".
 */
const QUANTAS_MENORES = 3;
const ESCONDIDA_NA_LATERAL_ESTREITA = "lg:max-xl:hidden";

type AcoesDaSugestao = {
  aoAdicionar: (sugestao: Sugestao<Atividade>) => void;
  aoDispensar: (sugestao: Sugestao<Atividade>) => void;
};

/** Coluna da direita do Início (prancha 03): o que cabe nos turnos livres, com Agora não e Adicionar. */
export function SugestoesParaVoce({
  sugestoes,
  aoAdicionar,
  aoDispensar,
}: { sugestoes: Sugestao<Atividade>[] } & AcoesDaSugestao) {
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [primeira, ...outras] = sugestoes;
  const menores = mostrarTodas ? outras : outras.slice(0, QUANTAS_MENORES);
  const acoes = { aoAdicionar, aoDispensar };
  const sobramNaLateralLarga = outras.length > QUANTAS_MENORES;
  const sobramNaLateralEstreita = outras.length > QUANTAS_MENORES - 1;

  return (
    <aside aria-labelledby="titulo-das-sugestoes" className="flex flex-col gap-3">
      <div className="mb-0.5 flex items-baseline justify-between gap-3">
        <h2 id="titulo-das-sugestoes" className="text-titulo-secao">
          Sugestões para você
        </h2>
        {/* O total, e não "1 de N": todas ficam na tela (as que sobram, no Mostrar mais). */}
        {sugestoes.length > 0 && (
          <span className="text-menor text-texto-suave">
            {sugestoes.length} {sugestoes.length === 1 ? "sugestão" : "sugestões"}
          </span>
        )}
      </div>

      {primeira ? <SugestaoGrande sugestao={primeira} {...acoes} /> : <SemSugestoes />}

      {menores.length > 0 && (
        <ul className="grid gap-3">
          {menores.map((sugestao, posicao) => (
            <li
              key={sugestao.atividade.id}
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
    </aside>
  );
}

function SugestaoGrande({ sugestao, aoAdicionar, aoDispensar }: { sugestao: Sugestao<Atividade> } & AcoesDaSugestao) {
  const { atividade } = sugestao;
  return (
    <article className="overflow-hidden rounded-[24px] border border-borda bg-cartao">
      <div className="relative h-[176px]">
        <Image
          src={fotoDa(atividade)}
          alt=""
          fill
          sizes="(min-width: 1280px) 560px, (min-width: 1024px) 360px, 100vw"
          placeholder="blur"
          className="object-cover"
        />
      </div>
      <div className="grid gap-2 px-5 pb-5 pt-4">
        <EtiquetasDaSugestao sugestao={sugestao} />
        <h3 className="text-titulo-cartao">{atividade.titulo}</h3>
        <p className="text-texto-suave">{fraseDaSugestao(sugestao)}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2.5">
          <Botao variante="secundario" onClick={() => aoDispensar(sugestao)} aria-label={`Agora não: ${atividade.titulo}`}>
            Agora não
          </Botao>
          <Botao onClick={() => aoAdicionar(sugestao)} aria-label={`Adicionar ${atividade.titulo}`}>
            Adicionar
          </Botao>
        </div>
      </div>
    </article>
  );
}

/** "Tarde", "Ficou para trás", "De graça", "Ao ar livre": o turno, de onde veio e o que a atividade tem. */
function EtiquetasDaSugestao({ sugestao }: { sugestao: Sugestao<Atividade> }) {
  const { atividade, lugar, origem } = sugestao;
  const mostrarAoArLivre = atividade.ao_ar_livre && atividade.categoria !== "ar_livre";
  return (
    <div className="flex flex-wrap gap-1.5">
      <Etiqueta tipo="turno">{lugar.turno ? ROTULO_TURNO[lugar.turno] : "O dia todo"}</Etiqueta>
      {origem === "ficou_para_tras" && <Etiqueta tipo="atrasada">Ficou para trás</Etiqueta>}
      {atividade.preco && <Etiqueta>{atividade.preco}</Etiqueta>}
      {atividade.categoria && <Etiqueta>{ROTULO_CATEGORIA[atividade.categoria]}</Etiqueta>}
      {mostrarAoArLivre && <Etiqueta>Ao ar livre</Etiqueta>}
    </div>
  );
}

function SugestaoMenor({ sugestao, aoAdicionar, aoDispensar }: { sugestao: Sugestao<Atividade> } & AcoesDaSugestao) {
  const { atividade, lugar, origem } = sugestao;
  return (
    <article className="flex items-center gap-3.5 rounded-[20px] border border-borda bg-cartao py-2.5 pl-2.5 pr-3">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-[14px]">
        <Image src={fotoDa(atividade)} alt="" fill sizes="64px" className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-corpo font-bold leading-snug tracking-normal">{atividade.titulo}</h3>
        <p className="text-menor text-texto-suave">
          {origem === "ficou_para_tras" && <span className="font-semibold text-coral-texto">Ficou para trás. </span>}
          {quandoDaSugestao(lugar)}
        </p>
      </div>
      <BotaoIcone icone="x" rotulo={`Agora não: ${atividade.titulo}`} onClick={() => aoDispensar(sugestao)} />
      <BotaoIcone icone="mais" rotulo={`Adicionar ${atividade.titulo}`} destaque onClick={() => aoAdicionar(sugestao)} />
    </article>
  );
}

function SemSugestoes() {
  return (
    <div className="grid gap-1.5 rounded-[24px] border border-borda bg-cartao px-5 py-5">
      <p className="font-bold">Nada para sugerir agora</p>
      <p className="text-menor text-texto-suave">
        O que ficar para trás ou for para o Se der tempo aparece aqui, já num turno livre em que cabe.
      </p>
    </div>
  );
}
