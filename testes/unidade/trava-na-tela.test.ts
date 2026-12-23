import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GavetaNovaAtividade } from "@/app/cronograma/GavetaNovaAtividade";
import { rascunhoInicial } from "@/app/cronograma/dados-atividade";
import { TurnosDoDia } from "@/app/TurnosDoDia";
import type { Atividade, Viagem } from "@/repositorio/tipos";

// No Início, enquanto uma gravação não volta, o círculo de feita e o Salvar da gaveta ficam
// apagados: um toque nessa hora conferiria um plano velho (programa repetido, turno estourado).
// A trava em si tem os testes dela (uma-gravacao-por-vez.test.ts); aqui é só o desenho.

const DIA = "2026-12-23";
const AGORA = new Date("2026-12-23T13:00:00Z"); // 10h em São Paulo

const VIAGEM: Viagem = {
  id: "viagem-do-rio",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-21",
  data_fim: "2026-12-31",
  ritmo: 2,
  gostos: [],
  ativa: true,
  criado_em: "2026-12-01T12:00:00Z",
  atualizado_em: "2026-12-01T12:00:00Z",
};

const MUSEU: Atividade = {
  id: "museu",
  viagem_id: VIAGEM.id,
  titulo: "Museu do Amanhã",
  data: DIA,
  turno: "manha",
  duracao: "turno_todo",
  prioridade: "normal",
  ao_ar_livre: false,
  data_fixa: false,
  ordem: 0,
  estado: "planejada",
  feita_em: null,
  criado_em: "2026-12-01T12:00:00Z",
  atualizado_em: "2026-12-01T12:00:00Z",
  apagado_em: null,
};

/** A tag de abertura do botão achado por um pedaço dela, como `aria-label="Feita: Museu do Amanhã"`. */
function tagDoBotao(html: string, pedaco: string): string {
  const tag = html.match(/<button[^>]*>/g)?.find((botao) => botao.includes(pedaco));
  if (!tag) throw new Error(`Nenhum botão com ${pedaco}`);
  return tag;
}

// `disabled=""` e não só `disabled`: a classe do botão já tem `disabled:opacity-50`.
const APAGADO = 'disabled=""';

describe("o círculo de feita do Início", () => {
  function desenharTurnos(travado: boolean) {
    return renderToString(
      createElement(TurnosDoDia, {
        data: DIA,
        atividades: [MUSEU],
        bloqueados: [],
        turnoEmAndamento: "manha",
        aoMarcarFeita: vi.fn(),
        travado,
      }),
    );
  }

  it("fica apagado enquanto outra gravação não volta", () => {
    expect(tagDoBotao(desenharTurnos(true), 'aria-label="Feita: Museu do Amanhã"')).toContain(APAGADO);
  });

  it("fica aceso sem gravação no meio do caminho", () => {
    expect(tagDoBotao(desenharTurnos(false), 'aria-label="Feita: Museu do Amanhã"')).not.toContain(APAGADO);
  });
});

describe("o Salvar da gaveta Nova atividade", () => {
  function desenharGaveta(outraGravacao?: boolean) {
    const dias = ["2026-12-23", "2026-12-24"];
    const rascunho = { ...rascunhoInicial("2026-12-24", dias, DIA, AGORA, VIAGEM.fuso), titulo: "Sorvete na orla" };
    return renderToString(
      createElement(GavetaNovaAtividade, {
        rascunho,
        lugar: { data: "2026-12-24", turno: "manha" },
        plano: { viagem: VIAGEM, atividades: [], bloqueados: [] },
        diasParaEscolher: dias,
        aoMudar: vi.fn(),
        aoFechar: vi.fn(),
        aoSalvar: vi.fn(async () => {}),
        // Sem a prop, como no Cronograma, que não tem a trava do Início.
        ...(outraGravacao === undefined ? {} : { outraGravacao }),
      }),
    );
  }

  it("fica apagado no Início enquanto outra gravação não volta", () => {
    expect(tagDoBotao(desenharGaveta(true), 'type="submit"')).toContain(APAGADO);
  });

  it("fica aceso no Início sem gravação no meio do caminho", () => {
    expect(tagDoBotao(desenharGaveta(false), 'type="submit"')).not.toContain(APAGADO);
  });

  it("fica aceso no Cronograma, que não passa a trava", () => {
    expect(tagDoBotao(desenharGaveta(), 'type="submit"')).not.toContain(APAGADO);
  });
});
