import type { Metadata } from "next";
import { BolinhaCategoria } from "@/componentes/BolinhaCategoria";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { CartaoTurno } from "@/componentes/CartaoTurno";
import { Etiqueta } from "@/componentes/Etiqueta";
import { Logo } from "@/componentes/Logo";
import { Navbar } from "@/componentes/Navbar";
import { SeletorTamanhoTexto } from "@/componentes/SeletorTamanhoTexto";
import { CATEGORIAS, ROTULO_CATEGORIA, TURNOS } from "@/dominio/tipos";
import { ExemploInterativo } from "./ExemploInterativo";

export const metadata: Metadata = { title: "Guia visual" };

const CORES_APOIO = [
  ["Branco", "bg-branco", "#FCFAF7"],
  ["Texto", "bg-texto", "#1F2A2E"],
  ["Texto suave", "bg-texto-suave", "#56646A"],
  ["Mar claro", "bg-mar-claro", "#DCEDE9"],
  ["Dia que já passou", "bg-passou", "#D9E3DF"],
  ["Coral claro", "bg-coral-claro", "#FCE5DE"],
  ["Coral para texto", "bg-coral-texto", "#B4432B"],
] as const;

const TIPOGRAFIA = [
  ["text-titulo-pagina font-titulo font-semibold", "Para onde você vai?", "42 px, título da página"],
  ["text-titulo-secao font-titulo font-semibold", "Sugestões para você", "26 px, seção"],
  ["text-titulo-cartao font-titulo font-semibold", "Pôr do sol no Arpoador", "21 px, cartão"],
  ["text-corpo-grande font-bold", "Museu do Amanhã", "19 px, programa nos turnos do Início"],
  ["text-corpo", "Chegue uns 30 minutos antes para pegar lugar na pedra.", "17 px, texto"],
  ["text-menor text-texto-suave", "Terça, 22, à tarde", "15 px, o menor do site"],
] as const;

function Rotulo({ children }: { children: string }) {
  return <h2 className="mb-3 font-sans text-menor font-semibold text-texto-suave">{children}</h2>;
}

/** Prancha 01 do protótipo v4 reproduzida com os tokens e componentes reais. */
export default function GuiaVisual() {
  return (
    <>
      <Navbar />
      <main className="largura-da-pagina grid flex-1 grid-cols-1 gap-14 py-8 sm:py-12 lg:grid-cols-2">
        <div className="flex flex-col gap-10">
          <section>
            <Rotulo>Logo</Rotulo>
            <div className="flex items-end gap-6 text-[28px]">
              <Logo tamanho={72} />
              <Logo tamanho={36} comNome={false} />
              <Logo tamanho={22} comNome={false} />
            </div>
          </section>

          <section>
            <Rotulo>Cores, regra 60-30-10</Rotulo>
            <div className="grid h-[150px] grid-cols-[3fr_1.6fr_1fr] overflow-hidden rounded-painel border border-borda">
              <div className="flex flex-col justify-end bg-fundo p-4">
                <strong className="font-titulo text-titulo-secao">60%</strong>
                <span className="text-menor">Areia #F2EBE1, fundo das páginas</span>
              </div>
              <div className="flex flex-col justify-end bg-mar p-4 text-branco">
                <strong className="font-titulo text-titulo-secao">30%</strong>
                <span className="text-menor">Mar #1F6F6B, botões, aba ativa e turno de agora</span>
              </div>
              <div className="flex flex-col justify-end bg-coral p-4 text-texto">
                <strong className="font-titulo text-titulo-secao">10%</strong>
                <span className="text-menor">Coral #F06B4F</span>
              </div>
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
              {CORES_APOIO.map(([nome, classe, hex]) => (
                <li key={nome} className="flex items-center gap-2">
                  <span className={`size-7 rounded-lg border border-borda ${classe}`} aria-hidden="true" />
                  {nome} {hex}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <Rotulo>Categorias de atividade, na bolinha de cada uma</Rotulo>
            <ul className="flex flex-wrap gap-6">
              {CATEGORIAS.map((categoria) => (
                <li key={categoria} className="flex items-center gap-2">
                  <BolinhaCategoria categoria={categoria} grande />
                  {ROTULO_CATEGORIA[categoria]}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-10">
          <section>
            <Rotulo>Tipografia</Rotulo>
            <p className="mb-3">
              Títulos em <strong>Bricolage Grotesque</strong>. Texto em <strong>Plus Jakarta Sans</strong>.
            </p>
            <ul className="divide-y divide-borda">
              {TIPOGRAFIA.map(([classe, exemplo, nota]) => (
                <li key={nota} className="flex items-baseline justify-between gap-6 py-2.5">
                  <span className={classe}>{exemplo}</span>
                  <span className="shrink-0 text-menor text-texto-suave">{nota}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <Rotulo>Tamanho do texto</Rotulo>
            <SeletorTamanhoTexto variante="cartoes" />
            <p className="mt-2 text-menor text-texto-suave">Fica no botão Aa da navbar e vale para o site inteiro.</p>
          </section>

          <section>
            <Rotulo>Botões</Rotulo>
            <div className="flex flex-wrap items-center gap-3">
              <Botao>Adicionar ao cronograma</Botao>
              <Botao variante="secundario">Agora não</Botao>
              <Botao variante="texto">Ver mês</Botao>
              <BotaoIcone icone="x" rotulo="Fechar" />
              <BotaoIcone icone="mais" rotulo="Nova atividade" destaque />
            </div>
          </section>

          <section>
            <Rotulo>Etiquetas e turnos</Rotulo>
            <div className="flex flex-wrap gap-2">
              <Etiqueta tipo="turno">Tarde</Etiqueta>
              <Etiqueta tipo="agora">Agora</Etiqueta>
              <Etiqueta tipo="atrasada">Ficou para trás</Etiqueta>
              <Etiqueta>De graça</Etiqueta>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {TURNOS.map((turno) => (
                <CartaoTurno key={turno} turno={turno} agora={turno === "tarde"} />
              ))}
            </div>
            <p className="mt-2 text-menor text-texto-suave">
              Quando chega a hora, o turno fica selecionado sozinho, no Início e no cronograma.
            </p>
          </section>

          <section>
            <Rotulo>Gaveta e aviso com Desfazer</Rotulo>
            <ExemploInterativo />
          </section>
        </div>
      </main>
    </>
  );
}
