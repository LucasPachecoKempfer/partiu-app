import { describe, expect, it } from "vitest";
import { IDEIAS_GENERICAS } from "@/catalogo";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import type { TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";
import {
  acrescentarAoRascunho,
  aplicarAjustes,
  chaveDoItem,
  criarSorteio,
  lugarAceitaAcrescentado,
  montarRascunho,
  programaParaAcrescentar,
  rascunhoComAjustes,
  sobraProgramaNoTurno,
  tirarDoRascunho,
  type AjustesDoRascunho,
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

  it("o x só esvazia o lugar: o rascunho montado de novo não sorteia os outros", () => {
    const tirado = montado[2];
    const ajustado = rascunhoComAjustes(doRio, tirarDoRascunho(semAjustes, tirado));
    expect(ajustado).toEqual(montado.filter((item) => item !== tirado));
  });

  it("o x tira também as cópias acrescentadas do mesmo programa", () => {
    const [noMontado] = montado;
    const copia = { ...noMontado, data: "2026-12-21", turno: "noite" as Turno, horario: null };
    const outro = { data: "2026-12-21", turno: "manha" as Turno, horario: null, programa: programa() };
    const ajustes = tirarDoRascunho({ tirados: [], acrescentados: [copia, outro] }, noMontado);
    expect(ajustes).toEqual({ tirados: [noMontado], acrescentados: [outro] });
  });

  it("o programa tirado não aparece em outro dia do rascunho montado", () => {
    const [tirado] = montado;
    const emOutroDia = { ...tirado, data: "2026-12-21" };
    expect(aplicarAjustes([emOutroDia], { ...semAjustes, tirados: [tirado] }, doRio)).toEqual([]);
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
    const semProgramas = { ...doRio, programas: [], ideias: [] };
    expect(programaParaAcrescentar({ data: "2026-12-19", turno: "manha" }, [], semAjustes, semProgramas)).toBeNull();
    expect(sobraProgramaNoTurno("manha", [], semAjustes, semProgramas)).toBe(false);
    expect(sobraProgramaNoTurno("manha", montado, semAjustes, doRio)).toBe(true);
  });

  it("o programa tirado não volta em outro lugar quando o rascunho é montado de novo", () => {
    const comRitmo2 = pedido({ viagem: { ritmo: 2 } });
    const comRitmo3 = { ...comRitmo2, viagem: { ...comRitmo2.viagem, ritmo: 3 as Ritmo } };
    const antes = montarRascunho(comRitmo2);
    const depois = montarRascunho(comRitmo3);
    // Um programa que, com o ritmo novo, o sorteio põe em outro dia ou turno.
    const tirado = antes.find((item) =>
      depois.some((outro) => outro.programa.id === item.programa.id && chaveDoItem(outro) !== chaveDoItem(item)),
    );
    expect(tirado).toBeDefined();

    const ajustado = aplicarAjustes(depois, { ...semAjustes, tirados: [tirado!] }, comRitmo3);
    expect(ajustado.map((item) => item.programa.id)).not.toContain(tirado!.programa.id);
  });

  it("tirar o programa do montado não traz de volta a cópia que a pessoa tinha acrescentado", () => {
    const [noMontado] = montado;
    const copiaAcrescentada = { ...noMontado, data: "2026-12-21", turno: "noite" as Turno, horario: null };
    const ajustes = { tirados: [noMontado], acrescentados: [copiaAcrescentada] };
    const ajustado = aplicarAjustes(montado, ajustes, doRio);
    expect(ajustado.map((item) => item.programa.id)).not.toContain(noMontado.programa.id);
  });

  describe("turno que já começou", () => {
    const duasDaTardeDoPrimeiroDia = { ...doRio, agora: new Date("2026-12-19T17:00:00Z") };

    it("o + não traz programa para ele", () => {
      expect(programaParaAcrescentar({ data: "2026-12-19", turno: "manha" }, [], semAjustes, duasDaTardeDoPrimeiroDia)).toBeNull();
      expect(programaParaAcrescentar({ data: "2026-12-19", turno: "noite" }, [], semAjustes, duasDaTardeDoPrimeiroDia)).not.toBeNull();
    });

    it("o + da manhã dos outros dias continua com programa", () => {
      expect(sobraProgramaNoTurno("manha", [], semAjustes, duasDaTardeDoPrimeiroDia)).toBe(true);
      expect(programaParaAcrescentar({ data: "2026-12-20", turno: "manha" }, [], semAjustes, duasDaTardeDoPrimeiroDia)).not.toBeNull();
    });

    it("o acrescentado antes de o turno começar some", () => {
      const naManha = { data: "2026-12-19", turno: "manha" as Turno, horario: null, programa: programa() };
      const ajustado = aplicarAjustes([], { ...semAjustes, acrescentados: [naManha] }, duasDaTardeDoPrimeiroDia);
      expect(ajustado).toEqual([]);
    });
  });

  it("o turno aceita o + só dentro das datas, livre e antes de começar", () => {
    const comNoiteOcupada = { ...doRio, bloqueados: [bloqueio("2026-12-19", "noite")] };
    expect(lugarAceitaAcrescentado({ data: "2026-12-19", turno: "tarde" }, comNoiteOcupada)).toBe(true);
    expect(lugarAceitaAcrescentado({ data: "2026-12-19", turno: "noite" }, comNoiteOcupada)).toBe(false);
    expect(lugarAceitaAcrescentado({ data: "2026-12-20", turno: "noite" }, comNoiteOcupada)).toBe(true);
    expect(lugarAceitaAcrescentado({ data: "2026-12-18", turno: "tarde" }, comNoiteOcupada)).toBe(false);
    expect(lugarAceitaAcrescentado({ data: "2026-12-22", turno: "tarde" }, comNoiteOcupada)).toBe(false);
  });

  it("o acrescentado some quando o rascunho novo põe um passeio de dia todo no dia dele", () => {
    const passeio = { data: "2026-12-20", turno: null, horario: null, programa: programa({ duracao: "dia_todo", turnos: [] }) };
    const naNoite = { data: "2026-12-20", turno: "noite" as Turno, horario: null, programa: programa() };
    const ajustado = aplicarAjustes([passeio], { ...semAjustes, acrescentados: [naNoite] }, doRio);
    expect(ajustado).toEqual([passeio]);
    // Sem o passeio, que a pessoa tirou, o acrescentado volta a aparecer.
    expect(aplicarAjustes([passeio], { tirados: [passeio], acrescentados: [naNoite] }, doRio)).toEqual([naNoite]);
  });

  it("o + tira a cópia antiga e escondida do mesmo programa, para ele não pular de turno", () => {
    const repetido = programa();
    const escondido = { data: "2026-12-23", turno: "tarde" as Turno, horario: null, programa: repetido };
    const novo = { ...escondido, data: "2026-12-19" };
    const ajustes = acrescentarAoRascunho({ tirados: [], acrescentados: [escondido] }, novo);
    expect(ajustes.acrescentados).toEqual([novo]);

    // A volta passa para o dia 23 de novo: o programa fica onde a pessoa o pôs por último.
    const comVoltaNo23 = { ...doRio, viagem: { ...doRio.viagem, data_fim: "2026-12-23" } };
    expect(aplicarAjustes([], ajustes, comVoltaNo23)).toEqual([novo]);
  });

  it("o mesmo programa acrescentado duas vezes entra uma vez só, no lugar mais novo", () => {
    const repetido = programa();
    const antigo = { data: "2026-12-20", turno: "manha" as Turno, horario: null, programa: repetido };
    const novo = { ...antigo, data: "2026-12-21" };
    const ajustado = aplicarAjustes([], { ...semAjustes, acrescentados: [antigo, novo] }, doRio);
    expect(ajustado).toEqual([novo]);
  });

  it("depois do x, o + não traz de volta o programa tirado", () => {
    // Um programa só: com vários, o + pegaria outro, e o teste passaria sem conferir nada.
    const umPrograma = { ...doRio, programas: [programa()], ideias: [] };
    const [tirado] = rascunhoComAjustes(umPrograma, semAjustes);
    const ajustes = tirarDoRascunho(semAjustes, tirado);
    const visivel = rascunhoComAjustes(umPrograma, ajustes);
    const lugar = { data: tirado.data, turno: tirado.turno as Turno };
    expect(programaParaAcrescentar(lugar, visivel, ajustes, umPrograma)).toBeNull();
    expect(sobraProgramaNoTurno(lugar.turno, visivel, ajustes, umPrograma)).toBe(false);
  });

  it("o acrescentado escondido não apaga o mesmo programa do rascunho montado", () => {
    const noMontado = { data: "2026-12-19", turno: "manha" as Turno, horario: null, programa: programa() };
    const foraDasDatas = { ...noMontado, data: "2026-12-23", turno: "noite" as Turno };
    expect(aplicarAjustes([noMontado], { ...semAjustes, acrescentados: [foraDasDatas] }, doRio)).toEqual([noMontado]);
  });

  it("o acrescentado some quando sai das datas ou cai num turno ocupado", () => {
    const fora = { data: "2026-12-25", turno: "manha" as Turno, horario: null, programa: programa() };
    const ocupado = { data: "2026-12-19", turno: "noite" as Turno, horario: null, programa: programa() };
    const ajustes = { ...semAjustes, acrescentados: [fora, ocupado] };

    const ajustado = aplicarAjustes(montado, ajustes, { ...doRio, bloqueados: [bloqueio("2026-12-19", "noite")] });
    expect(ajustado).toEqual(montado);
  });

  it("quando o rascunho novo sorteia o programa acrescentado, vale o lugar que a pessoa escolheu", () => {
    const noMontado = { data: "2026-12-19", turno: "manha" as Turno, horario: null, programa: programa() };
    const outro = { data: "2026-12-19", turno: "tarde" as Turno, horario: null, programa: programa() };
    const acrescentado = { ...noMontado, data: "2026-12-20", turno: "noite" as Turno };
    const ajustado = aplicarAjustes([noMontado, outro], { ...semAjustes, acrescentados: [acrescentado] }, doRio);
    expect(ajustado).toEqual([outro, acrescentado]);
  });

  it("o acrescentado continua no mesmo lugar quando a pessoa muda o formulário", () => {
    const comRitmo1 = pedido({ viagem: { ritmo: 1 }, programas: RIO_DE_JANEIRO.programas, ideias: [...IDEIAS_GENERICAS] });
    const antes = rascunhoComAjustes(comRitmo1, semAjustes);
    const lugaresVazios = [
      { data: "2026-12-19", turno: "manha" as Turno },
      { data: "2026-12-19", turno: "tarde" as Turno },
      { data: "2026-12-20", turno: "noite" as Turno },
    ].filter((lugar) => !antes.some((item) => item.data === lugar.data && item.turno === lugar.turno));
    let ajustes: AjustesDoRascunho<ProgramaParaRascunho> = semAjustes;
    for (const lugar of lugaresVazios) {
      const novo = programaParaAcrescentar(lugar, rascunhoComAjustes(comRitmo1, ajustes), ajustes, comRitmo1);
      if (novo) ajustes = acrescentarAoRascunho(ajustes, novo);
    }
    expect(ajustes.acrescentados.length).toBeGreaterThan(0);

    const comRitmo3 = { ...comRitmo1, viagem: { ...comRitmo1.viagem, ritmo: 3 as Ritmo } };
    // O caso existe de verdade: o sorteio com o ritmo novo põe um acrescentado em outro lugar.
    const programasAcrescentados = new Set(ajustes.acrescentados.map((item) => item.programa.id));
    const chavesAcrescentadas = new Set(ajustes.acrescentados.map(chaveDoItem));
    const sorteadoEmOutroLugar = montarRascunho(comRitmo3).some(
      (item) => programasAcrescentados.has(item.programa.id) && !chavesAcrescentadas.has(chaveDoItem(item)),
    );
    expect(sorteadoEmOutroLugar).toBe(true);

    const depois = rascunhoComAjustes(comRitmo3, ajustes).map(chaveDoItem);
    expect(depois).toEqual(expect.arrayContaining(ajustes.acrescentados.map(chaveDoItem)));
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
