import type { ReactNode } from "react";
import { ROTULO_FAIXA_DE_PRECO, type ProgramaOuIdeia } from "@/catalogo/esquema";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import type { OpcaoDaConversa } from "@/dominio/conversa";
import { fraseDoLugar } from "@/dominio/lugar-da-atividade";
import { contaNoPlano } from "@/dominio/plano";
import { quandoDaSugestao } from "@/dominio/sugestoes";
import { ROTULO_TURNO, TURNO_NA_FRASE } from "@/dominio/tipos";
import type { Atividade } from "@/repositorio/tipos";

export type OpcaoNaTela = OpcaoDaConversa<Atividade, ProgramaOuIdeia>;

export type AcoesDasOpcoes = {
  aoAdicionar: (opcao: Extract<OpcaoNaTela, { tipo: "programa" }>) => void;
  aoDispensar: (programa: ProgramaOuIdeia) => void;
  aoTrocar: (opcao: Extract<OpcaoNaTela, { tipo: "troca" }>) => void;
  aoMover: (atividade: Atividade) => void;
};

/**
 * A lista de uma resposta do assistente (prancha 03): cada programa com Adicionar e x, cada
 * troca de chuva com Trocar, cada programa de um dia cheio com Mover. Depois do toque, a linha
 * mostra o que aconteceu, lido do plano: o Desfazer do aviso devolve a linha ao que era.
 */
export function OpcoesDaConversa({
  opcoes,
  atividades,
  dispensados,
  ...acoes
}: {
  opcoes: OpcaoNaTela[];
  atividades: readonly Atividade[];
  dispensados: ReadonlySet<string>;
} & AcoesDasOpcoes) {
  // O x some com o programa da lista; o que já foi adicionado continua, marcado.
  const visiveis = opcoes.filter(
    (opcao) => opcao.tipo === "mover" || !dispensados.has(opcao.programa.id) || veioDoPrograma(opcao.programa, atividades),
  );
  if (visiveis.length === 0) return null;

  return (
    <ul className="max-w-[680px] overflow-hidden rounded-cartao border border-borda">
      {visiveis.map((opcao) => (
        <li key={chaveDaOpcao(opcao)} className="border-b border-borda last:border-b-0">
          <LinhaDaOpcao opcao={opcao} atividades={atividades} {...acoes} />
        </li>
      ))}
    </ul>
  );
}

function chaveDaOpcao(opcao: OpcaoNaTela): string {
  if (opcao.tipo === "mover") return `mover ${opcao.atividade.id}`;
  if (opcao.tipo === "troca") return `troca ${opcao.atividade.id}`;
  return `programa ${opcao.programa.id}`;
}

/** A atividade que entrou no plano a partir deste programa, se entrou. */
function veioDoPrograma(programa: { id: string }, atividades: readonly Atividade[]): Atividade | undefined {
  return atividades.find((atividade) => atividade.sugestao_id === programa.id && contaNoPlano(atividade));
}

function LinhaDaOpcao({
  opcao,
  atividades,
  aoAdicionar,
  aoDispensar,
  aoTrocar,
  aoMover,
}: { opcao: OpcaoNaTela; atividades: readonly Atividade[] } & AcoesDasOpcoes) {
  if (opcao.tipo === "mover") {
    const agora = atividades.find((atividade) => atividade.id === opcao.atividade.id);
    const quando = opcao.atividade.turno ? ROTULO_TURNO[opcao.atividade.turno] : "Dia todo";
    if (agora && !agora.data) {
      return <Linha titulo={opcao.atividade.titulo} detalhe="Está no Se der tempo" feito="Movido" />;
    }
    return (
      <Linha titulo={opcao.atividade.titulo} detalhe={quando}>
        <Botao
          variante="secundario"
          compacto
          onClick={() => aoMover(opcao.atividade)}
          aria-label={`Mover ${opcao.atividade.titulo} para o Se der tempo`}
        >
          Mover
        </Botao>
      </Linha>
    );
  }

  const entrou = veioDoPrograma(opcao.programa, atividades);
  if (entrou) {
    const lugar = entrou.data ? fraseDoLugar({ data: entrou.data, turno: entrou.turno ?? null }) : "em Se der tempo";
    const feito = opcao.tipo === "troca" ? "Trocado" : "Adicionado";
    return <Linha titulo={opcao.programa.titulo} detalhe={`No cronograma, ${lugar}`} feito={feito} />;
  }

  if (opcao.tipo === "troca") {
    const turno = opcao.atividade.turno ? TURNO_NA_FRASE[opcao.atividade.turno] : "";
    return (
      <Linha titulo={opcao.programa.titulo} detalhe={`No lugar de ${opcao.atividade.titulo}, ${turno}`}>
        <Botao compacto onClick={() => aoTrocar(opcao)} aria-label={`Trocar ${opcao.atividade.titulo} por ${opcao.programa.titulo}`}>
          Trocar
        </Botao>
      </Linha>
    );
  }

  return (
    <Linha titulo={opcao.programa.titulo} detalhe={detalheDoPrograma(opcao)}>
      <BotaoIcone icone="x" rotulo={`Agora não: ${opcao.programa.titulo}`} onClick={() => aoDispensar(opcao.programa)} />
      <Botao compacto onClick={() => aoAdicionar(opcao)} aria-label={`Adicionar ${opcao.programa.titulo}`}>
        <Icone nome="mais" tamanho={18} />
        Adicionar
      </Botao>
    </Linha>
  );
}

/** "Sábado, 26, à noite. Lapa. Até R$ 30." */
function detalheDoPrograma({ programa, lugar }: Extract<OpcaoNaTela, { tipo: "programa" }>): string {
  const partes = [quandoDaSugestao(lugar), "local" in programa ? programa.local : null, ROTULO_FAIXA_DE_PRECO[programa.preco]];
  return partes.filter(Boolean).map((parte) => `${parte}.`).join(" ");
}

function Linha({
  titulo,
  detalhe,
  feito,
  children,
}: {
  titulo: string;
  detalhe: string;
  /** Depois do toque: "Adicionado", "Trocado", "Movido". A linha fica verde, sem botões. */
  feito?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-[18px] ${feito ? "bg-mar-claro" : "bg-cartao"}`}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold">{titulo}</p>
        <p className={`text-menor ${feito ? "text-mar" : "text-texto-suave"}`}>{detalhe}</p>
      </div>
      {feito ? (
        <p className="flex items-center gap-1.5 font-semibold text-mar">
          <Icone nome="ok" tamanho={18} />
          {feito}
        </p>
      ) : (
        <div className="flex items-center gap-2">{children}</div>
      )}
    </div>
  );
}
