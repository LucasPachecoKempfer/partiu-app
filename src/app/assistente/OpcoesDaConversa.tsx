import { useEffect, useRef, type ReactNode } from "react";
import { ROTULO_FAIXA_DE_PRECO, type ProgramaOuIdeia } from "@/catalogo/esquema";
import { Botao, BotaoIcone } from "@/componentes/Botao";
import { focoSePerdeu, foiOUltimoToque, marcarToque } from "@/componentes/foco";
import { Icone } from "@/componentes/Icone";
import type { OpcaoDaConversa } from "@/dominio/conversa";
import { fraseDoLugar } from "@/dominio/lugar-da-atividade";
import { quandoDaSugestao } from "@/dominio/sugestoes";
import { ROTULO_TURNO, TURNO_NA_FRASE } from "@/dominio/tipos";
import type { Atividade } from "@/repositorio/tipos";
import { opcoesVisiveis, pediuPeloNome, veioDoPrograma } from "./opcoes-visiveis";

export type OpcaoNaTela = OpcaoDaConversa<Atividade, ProgramaOuIdeia>;

export type AcoesDasOpcoes = {
  aoAdicionar: (opcao: Extract<OpcaoNaTela, { tipo: "programa" }>) => Promise<void>;
  aoDispensar: (programa: ProgramaOuIdeia) => void;
  aoTrocar: (opcao: Extract<OpcaoNaTela, { tipo: "troca" }>) => Promise<void>;
  aoMover: (atividade: Atividade) => Promise<void>;
  /** Uma gravação ainda não voltou: Adicionar, Trocar e Mover esperam. */
  gravando: boolean;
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
  const visiveis = opcoesVisiveis(opcoes, atividades, dispensados);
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

function LinhaDaOpcao({
  opcao,
  atividades,
  aoAdicionar,
  aoDispensar,
  aoTrocar,
  aoMover,
  gravando,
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
          disabled={gravando}
          onClick={() => void aoMover(opcao.atividade)}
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
        <Botao
          compacto
          disabled={gravando}
          onClick={() => void aoTrocar(opcao)}
          aria-label={`Trocar ${opcao.atividade.titulo} por ${opcao.programa.titulo}`}
        >
          Trocar
        </Botao>
      </Linha>
    );
  }

  return (
    <Linha titulo={opcao.programa.titulo} detalhe={detalheDoPrograma(opcao)}>
      {!pediuPeloNome(opcao) && (
        <BotaoIcone icone="x" rotulo={`Agora não: ${opcao.programa.titulo}`} onClick={() => aoDispensar(opcao.programa)} />
      )}
      <Botao compacto disabled={gravando} onClick={() => void aoAdicionar(opcao)} aria-label={`Adicionar ${opcao.programa.titulo}`}>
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
  // O botão tocado vira o texto "Adicionado": o foco iria para o topo da página, então fica aqui.
  // Só quando o toque foi nesta linha: a mesma atividade pode ter entrado pelas Sugestões.
  const linha = useRef<HTMLDivElement>(null);
  const textoDoFeito = useRef<HTMLParagraphElement>(null);
  const estavaFeito = useRef(Boolean(feito));
  useEffect(() => {
    const agoraFeito = Boolean(feito);
    const acabouDeSerFeito = agoraFeito && !estavaFeito.current;
    estavaFeito.current = agoraFeito;
    if (acabouDeSerFeito && foiOUltimoToque(linha.current) && focoSePerdeu()) textoDoFeito.current?.focus();
  }, [feito]);

  return (
    <div
      ref={linha}
      onClickCapture={(evento) => marcarToque(evento.currentTarget)}
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-[18px] ${feito ? "bg-mar-claro" : "bg-cartao"}`}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold">{titulo}</p>
        <p className={`text-menor ${feito ? "text-mar" : "text-texto-suave"}`}>{detalhe}</p>
      </div>
      {feito ? (
        <p ref={textoDoFeito} tabIndex={-1} className="flex items-center gap-1.5 font-semibold text-mar">
          <Icone nome="ok" tamanho={18} />
          {feito}
        </p>
      ) : (
        <div className="flex items-center gap-2">{children}</div>
      )}
    </div>
  );
}
