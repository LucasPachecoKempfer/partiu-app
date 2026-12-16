import { describe, expect, it } from "vitest";
import { IDEIAS_GENERICAS } from "@/catalogo";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import type { TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";
import {
  aplicarAjustes,
  criarSorteio,
  montarRascunho,
  programaParaAcrescentar,
  type ItemDoRascunho,
  type PedidoDeRascunho,
  type ProgramaParaRascunho,
} from "@/dominio/rascunho";
import type { Gosto, Ritmo, Turno } from "@/dominio/tipos";

const ANTES_DA_VIAGEM = new Date("2026-12-10T15:00:00Z");

let proximoId = 0;
function programa(campos: Partial<ProgramaParaRascunho> = {}): ProgramaParaRascunho {
  proximoId += 1;
  return { id: `p${proximoId}`, duracao: "turno_todo", turnos: ["manha", "tarde", "noite"], gostos: [], ...campos };
}

function variosProgramas(quantidade: number, campos: Partial<ProgramaParaRascunho> = {}) {
  return Array.from({ length: quantidade }, () => programa(campos));
}

type Pedido = PedidoDeRascunho<ProgramaParaRascunho>;

function pedido(campos: Partial<Omit<Pedido, "viagem">> & { viagem?: Partial<ViagemNoPlano> } = {}): Pedido {
  const { viagem, ...resto } = campos;
  return {
    viagem: { data_inicio: "2026-12-19", data_fim: "2026-12-21", ritmo: 2, fuso: "America/Sao_Paulo", ...viagem },
    bloqueados: [],
    programas: variosProgramas(30),
    ideias: [],
    gostos: [],
    semente: 1,
    agora: ANTES_DA_VIAGEM,
    ...resto,
  };
}

function doDia(itens: ItemDoRascunho<ProgramaParaRascunho>[], data: string) {
  return itens.filter((item) => item.data === data);
}

function turnosDoDia(itens: ItemDoRascunho<ProgramaParaRascunho>[], data: string) {
  return doDia(itens, data).map((item) => item.turno);
}

function bloqueio(data: string, turno: Turno): TurnoBloqueado {
  return { data, turno };
}

describe("montarRascunho", () => {
  it.each([1, 2, 3] as Ritmo[])("enche cada dia até o teto do ritmo (%i)", (ritmo) => {
    const itens = montarRascunho(pedido({ viagem: { ritmo } }));
    for (const data of ["2026-12-19", "2026-12-20", "2026-12-21"]) {
      expect(doDia(itens, data)).toHaveLength(ritmo);
    }
  });

  it("mostra os turnos de cada dia na ordem do dia", () => {
    const itens = montarRascunho(pedido({ viagem: { ritmo: 3 } }));
    expect(turnosDoDia(itens, "2026-12-19")).toEqual(["manha", "tarde", "noite"]);
  });

  it("não mexe nos turnos ocupados", () => {
    const bloqueados = [bloqueio("2026-12-19", "manha"), bloqueio("2026-12-19", "tarde")];
    const itens = montarRascunho(pedido({ viagem: { ritmo: 3 }, bloqueados }));
    expect(turnosDoDia(itens, "2026-12-19")).toEqual(["noite"]);
  });

  it("não repete programa na viagem", () => {
    const itens = montarRascunho(
      pedido({
        viagem: { data_inicio: "2026-12-19", data_fim: "2027-01-03", ritmo: 3 },
        programas: RIO_DE_JANEIRO.programas,
        ideias: [...IDEIAS_GENERICAS],
      }),
    );
    const ids = itens.map((item) => item.programa.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("a mesma semente monta o mesmo rascunho, e outra semente monta outro", () => {
    const doRio = { programas: RIO_DE_JANEIRO.programas, ideias: [...IDEIAS_GENERICAS] };
    const primeiro = montarRascunho(pedido({ ...doRio, semente: 7 }));
    expect(montarRascunho(pedido({ ...doRio, semente: 7 }))).toEqual(primeiro);
    expect(montarRascunho(pedido({ ...doRio, semente: 8 }))).not.toEqual(primeiro);
  });

  it("prefere os programas que combinam com os gostos da viagem", () => {
    const praias = variosProgramas(2, { gostos: ["praia"] });
    const gostos: Gosto[] = ["praia"];
    const itens = montarRascunho(
      pedido({ viagem: { data_fim: "2026-12-19" }, programas: [...variosProgramas(20), ...praias], gostos }),
    );
    expect(itens.map((item) => item.programa)).toEqual(expect.arrayContaining(praias));
  });

  it("quando os programas do destino acabam, usa as ideias; quando acabam também, deixa o turno livre", () => {
    const [doDestino] = variosProgramas(1);
    const ideias = variosProgramas(2);
    const itens = montarRascunho(
      pedido({ viagem: { data_fim: "2026-12-22", ritmo: 1 }, programas: [doDestino], ideias }),
    );
    expect(itens.map((item) => item.programa)).toEqual([doDestino, ...ideias]);
    expect(doDia(itens, "2026-12-22")).toEqual([]);
  });

  it("só põe o programa num turno em que ele faz sentido", () => {
    const itens = montarRascunho(
      pedido({ viagem: { data_fim: "2026-12-19", ritmo: 3 }, programas: variosProgramas(3, { turnos: ["noite"] }) }),
    );
    expect(turnosDoDia(itens, "2026-12-19")).toEqual(["noite"]);
  });

  it("deixa de fora os turnos que já começaram", () => {
    const duasDaTardeDoPrimeiroDia = new Date("2026-12-19T17:00:00Z");
    const itens = montarRascunho(pedido({ viagem: { ritmo: 3 }, agora: duasDaTardeDoPrimeiroDia }));
    expect(turnosDoDia(itens, "2026-12-19")).toEqual(["noite"]);
    expect(turnosDoDia(itens, "2026-12-20")).toEqual(["manha", "tarde", "noite"]);
  });

  describe("passeio de dia todo", () => {
    const passeios = variosProgramas(5, { duracao: "dia_todo", turnos: [] });
    const oitoDias = { data_inicio: "2026-12-19", data_fim: "2026-12-26" };

    function diasComPasseio(itens: ItemDoRascunho<ProgramaParaRascunho>[]) {
      return itens.filter((item) => item.turno === null).map((item) => item.data);
    }

    it("entra no segundo dia e depois de três em três, nunca no último", () => {
      const itens = montarRascunho(pedido({ viagem: oitoDias, programas: [...passeios, ...variosProgramas(30)] }));
      // O oitavo dia (26) seria a vez de outro passeio, mas é a volta.
      expect(diasComPasseio(itens)).toEqual(["2026-12-20", "2026-12-23"]);
      expect(doDia(itens, "2026-12-20")).toHaveLength(1);
    });

    it("não entra num dia com turno ocupado", () => {
      const bloqueados = [bloqueio("2026-12-20", "noite")];
      const itens = montarRascunho(pedido({ viagem: oitoDias, bloqueados, programas: [...passeios, ...variosProgramas(30)] }));
      expect(diasComPasseio(itens)).toEqual(["2026-12-23"]);
      expect(turnosDoDia(itens, "2026-12-20")).toHaveLength(2);
    });

    it("vem só do destino: a ideia genérica de dia todo não toma o dia", () => {
      const itens = montarRascunho(pedido({ viagem: oitoDias, programas: variosProgramas(30), ideias: passeios }));
      expect(diasComPasseio(itens)).toEqual([]);
    });
  });

  describe("horário", () => {
    const museu = programa({ turnos: ["manha", "tarde"], horario_tipico: "10:00" });
    const umDia = { data_fim: "2026-12-19", ritmo: 1 as Ritmo };

    it("mostra o horário típico quando o programa cai no turno dele", () => {
      const bloqueados = [bloqueio("2026-12-19", "tarde"), bloqueio("2026-12-19", "noite")];
      const [item] = montarRascunho(pedido({ viagem: umDia, bloqueados, programas: [museu] }));
      expect(item).toMatchObject({ turno: "manha", horario: "10:00" });
    });

    it("fica só com o turno quando o programa vai para outro turno", () => {
      const bloqueados = [bloqueio("2026-12-19", "manha"), bloqueio("2026-12-19", "noite")];
      const [item] = montarRascunho(pedido({ viagem: umDia, bloqueados, programas: [museu] }));
      expect(item).toMatchObject({ turno: "tarde", horario: null });
    });
  });
});

describe("o x e o + do rascunho", () => {
  const doRio = pedido({ programas: RIO_DE_JANEIRO.programas, ideias: [...IDEIAS_GENERICAS] });
  const montado = montarRascunho(doRio);
  const semAjustes = { tirados: [], acrescentados: [] };

  it("tirar um programa não muda os outros", () => {
    const tirado = montado[2];
    const ajustado = aplicarAjustes(montado, { ...semAjustes, tirados: [tirado] }, doRio);
    expect(ajustado).toEqual(montado.filter((item) => item !== tirado));
  });

  it("o + traz um programa que ainda não está no rascunho nem foi tirado", () => {
    const tirados = [montado[0]];
    const acrescentado = programaParaAcrescentar({ data: "2026-12-19", turno: "noite" }, montado, { ...semAjustes, tirados }, doRio);

    expect(acrescentado).toMatchObject({ data: "2026-12-19", turno: "noite" });
    const jaUsados = [...montado, ...tirados].map((item) => item.programa.id);
    expect(jaUsados).not.toContain(acrescentado?.programa.id);
    expect(acrescentado?.programa.turnos).toContain("noite");
  });

  it("o acrescentado entra no dia e no turno dele", () => {
    const acrescentado = programaParaAcrescentar({ data: "2026-12-21", turno: "manha" }, montado, semAjustes, doRio)!;
    const ajustado = aplicarAjustes(montado, { ...semAjustes, acrescentados: [acrescentado] }, doRio);
    expect(doDia(ajustado, "2026-12-21")).toContainEqual(acrescentado);
  });

  it("o + não traz nada quando não sobrou programa para o turno", () => {
    const fontes = { programas: [], ideias: [], gostos: [] };
    expect(programaParaAcrescentar({ data: "2026-12-19", turno: "manha" }, [], semAjustes, fontes)).toBeNull();
  });

  it("o acrescentado some quando sai das datas, cai num turno ocupado ou o rascunho novo já traz o programa", () => {
    const fora = { data: "2026-12-25", turno: "manha" as Turno, horario: null, programa: programa() };
    const ocupado = { data: "2026-12-19", turno: "noite" as Turno, horario: null, programa: programa() };
    const repetido = { ...montado[0], turno: "noite" as Turno };
    const ajustes = { ...semAjustes, acrescentados: [fora, ocupado, repetido] };

    const ajustado = aplicarAjustes(montado, ajustes, { ...doRio, bloqueados: [bloqueio("2026-12-19", "noite")] });
    expect(ajustado).toEqual(montado);
  });
});

describe("criarSorteio", () => {
  it("a mesma semente sorteia a mesma sequência, sempre dentro da quantidade", () => {
    const primeiro = criarSorteio(42);
    const segundo = criarSorteio(42);
    const sorteados = Array.from({ length: 50 }, () => primeiro(7));
    expect(Array.from({ length: 50 }, () => segundo(7))).toEqual(sorteados);
    expect(sorteados.every((posicao) => posicao >= 0 && posicao < 7)).toBe(true);
    expect(new Set(sorteados).size).toBeGreaterThan(1);
  });
});
