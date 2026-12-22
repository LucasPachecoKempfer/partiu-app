import { describe, expect, it } from "vitest";
import type { OpcaoNaTela } from "@/app/assistente/OpcoesDaConversa";
import { opcoesVisiveis, pediuPeloNome } from "@/app/assistente/opcoes-visiveis";
import type { IdeiaGenerica } from "@/catalogo/esquema";
import { FILTRO_VAZIO } from "@/dominio/pedido-livre";
import type { Atividade } from "@/repositorio/tipos";

const MUSEU: IdeiaGenerica = {
  id: "museu",
  titulo: "Museu",
  categoria: "cultura",
  gostos: [],
  duracao: "turno_todo",
  turnos: ["manha", "tarde"],
  preco: "ate_30",
  ao_ar_livre: false,
  dica: "Vá cedo.",
};

const LUGAR = { data: "2026-12-23", turno: "tarde" as const };
const SUGERIDO: OpcaoNaTela = { tipo: "programa", filtro: FILTRO_VAZIO, programa: MUSEU, lugar: LUGAR };
const PEDIDO_PELO_NOME: OpcaoNaTela = { ...SUGERIDO, filtro: { ...FILTRO_VAZIO, programaId: MUSEU.id } };
const DISPENSADOS = new Set([MUSEU.id]);

function doMuseu(campos: Partial<Atividade> = {}): Atividade {
  return {
    id: "atividade-do-museu",
    viagem_id: "viagem",
    titulo: "Museu",
    data: LUGAR.data,
    turno: LUGAR.turno,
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
    sugestao_id: MUSEU.id,
    ...campos,
  };
}

describe("as opções que aparecem na lista", () => {
  it("o programa dispensado com Agora não sai da lista", () => {
    expect(opcoesVisiveis([SUGERIDO], [], DISPENSADOS)).toEqual([]);
  });

  it("o programa pedido pelo nome aparece mesmo dispensado antes", () => {
    expect(opcoesVisiveis([PEDIDO_PELO_NOME], [], DISPENSADOS)).toEqual([PEDIDO_PELO_NOME]);
    expect(pediuPeloNome(PEDIDO_PELO_NOME)).toBe(true);
    expect(pediuPeloNome(SUGERIDO)).toBe(false);
  });

  it("pedir outro programa pelo nome não traz de volta este, que foi dispensado", () => {
    const pedidoDeOutro: OpcaoNaTela = { ...SUGERIDO, filtro: { ...FILTRO_VAZIO, programaId: "praia" } };
    expect(pediuPeloNome(pedidoDeOutro)).toBe(false);
    expect(opcoesVisiveis([pedidoDeOutro], [], DISPENSADOS)).toEqual([]);
  });

  it("uma atividade de outro programa no plano não traz de volta o dispensado", () => {
    const daPraia = doMuseu({ id: "atividade-da-praia", titulo: "Praia", sugestao_id: "praia" });
    expect(opcoesVisiveis([SUGERIDO], [daPraia], DISPENSADOS)).toEqual([]);
  });

  it("o que já entrou no plano continua, marcado, mesmo dispensado; o que saiu do plano não", () => {
    expect(opcoesVisiveis([SUGERIDO], [doMuseu()], DISPENSADOS)).toEqual([SUGERIDO]);
    expect(opcoesVisiveis([SUGERIDO], [doMuseu({ apagado_em: "2026-12-02T12:00:00Z" })], DISPENSADOS)).toEqual([]);
  });

  it("Mover e trocas de programa não dispensado sempre aparecem", () => {
    const mover: OpcaoNaTela = { tipo: "mover", atividade: doMuseu() };
    const troca: OpcaoNaTela = { tipo: "troca", atividade: doMuseu(), programa: { ...MUSEU, id: "outro" } };
    expect(opcoesVisiveis([mover, troca], [], DISPENSADOS)).toEqual([mover, troca]);
  });

  it("a troca por um programa dispensado sai da lista", () => {
    const troca: OpcaoNaTela = { tipo: "troca", atividade: doMuseu({ sugestao_id: null }), programa: MUSEU };
    expect(opcoesVisiveis([troca], [], DISPENSADOS)).toEqual([]);
  });
});
