import { describe, expect, it } from "vitest";
import { encaixar, type ContextoEncaixe } from "@/dominio/encaixe";
import type { AtividadeNoPlano, TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";

const FUSO = "America/Sao_Paulo";
const ANTES_DA_VIAGEM = new Date("2026-12-10T15:00:00Z");

let proximoId = 0;
function atividade(campos: Partial<AtividadeNoPlano>): AtividadeNoPlano {
  proximoId += 1;
  return { id: `a${proximoId}`, duracao: "rapidinho", estado: "planejada", ...campos };
}

function contexto(
  viagem: Partial<ViagemNoPlano>,
  atividades: AtividadeNoPlano[] = [],
  bloqueados: TurnoBloqueado[] = [],
  agora = ANTES_DA_VIAGEM,
): ContextoEncaixe {
  return {
    viagem: { data_inicio: "2026-12-19", data_fim: "2027-01-03", ritmo: 2, fuso: FUSO, ...viagem },
    atividades,
    bloqueados,
    agora,
  };
}

describe("O Partiu encaixa", () => {
  it("plano vazio: primeiro turno do primeiro dia", () => {
    expect(encaixar({ duracao: "rapidinho" }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "manha",
    });
  });

  it("prefere o turno que combina com a categoria", () => {
    expect(encaixar({ duracao: "turno_todo", categoria: "comida_festa" }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "noite",
    });
    expect(encaixar({ duracao: "rapidinho", categoria: "cultura" }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "tarde",
    });
  });

  it("prefere o turno que a pessoa já tinha escolhido, mesmo contra a categoria", () => {
    expect(encaixar({ duracao: "rapidinho", turnoPreferido: "noite" }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "noite",
    });
    expect(
      encaixar({ duracao: "rapidinho", categoria: "ar_livre", turnoPreferido: "tarde" }, contexto({})),
    ).toEqual({ data: "2026-12-19", turno: "tarde" });
  });

  it("o turno preferido não obriga: cheio em todos os dias, vai para outro turno", () => {
    const viagem = { data_inicio: "2026-12-19", data_fim: "2026-12-20" };
    const tardesCheias = ["2026-12-19", "2026-12-20"].map((data) =>
      atividade({ data, turno: "tarde", duracao: "turno_todo" }),
    );
    expect(encaixar({ duracao: "rapidinho", turnoPreferido: "tarde" }, contexto(viagem, tardesCheias))).toEqual({
      data: "2026-12-19",
      turno: "manha",
    });
  });

  it("pula os turnos que já começaram, no fuso da viagem", () => {
    const agora = new Date("2026-12-19T17:00:00Z"); // 14h em São Paulo: manhã e tarde já começaram
    expect(encaixar({ duracao: "rapidinho" }, contexto({}, [], [], agora))).toEqual({
      data: "2026-12-19",
      turno: "noite",
    });
  });

  it("às 7h a manhã de hoje ainda não começou", () => {
    const agora = new Date("2026-12-19T10:00:00Z"); // 7h em São Paulo
    expect(encaixar({ duracao: "rapidinho" }, contexto({}, [], [], agora))).toEqual({
      data: "2026-12-19",
      turno: "manha",
    });
  });

  it("com horário, só o turno daquele horário (12h30 é Tarde)", () => {
    expect(encaixar({ duracao: "rapidinho", horario: "12:30" }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "tarde",
    });
  });

  it("não abre turno novo num dia que já bateu o ritmo", () => {
    const ctx = contexto({ ritmo: 1 }, [atividade({ data: "2026-12-19", turno: "manha" })]);
    // A tarde do dia 19 combina com Cultura, mas abriria um segundo turno com ritmo Tranquilo.
    expect(encaixar({ duracao: "rapidinho", categoria: "cultura" }, ctx)).toEqual({
      data: "2026-12-20",
      turno: "tarde",
    });
  });

  it("espalha pelas férias: prefere dia com menos atividades que a média", () => {
    const ctx = contexto(
      { data_fim: "2026-12-20", ritmo: 3 },
      [atividade({ data: "2026-12-19", turno: "manha" })],
    );
    expect(encaixar({ duracao: "rapidinho" }, ctx)).toEqual({ data: "2026-12-20", turno: "manha" });
  });

  it("estoura o ritmo só quando não há outro jeito", () => {
    const ctx = contexto(
      { data_fim: "2026-12-19", ritmo: 1 },
      [atividade({ data: "2026-12-19", turno: "manha", duracao: "turno_todo" })],
    );
    expect(encaixar({ duracao: "rapidinho" }, ctx)).toEqual({ data: "2026-12-19", turno: "tarde" });
  });

  it("turno bloqueado conta como cheio", () => {
    const ctx = contexto({ data_fim: "2026-12-19", ritmo: 3 }, [], [
      { data: "2026-12-19", turno: "manha" },
      { data: "2026-12-19", turno: "tarde" },
    ]);
    expect(encaixar({ duracao: "turno_todo" }, ctx)).toEqual({ data: "2026-12-19", turno: "noite" });
  });

  it("um turno aguenta três rapidinhos e um turno todo não cabe ao lado de um rapidinho", () => {
    const umDia = { data_fim: "2026-12-19", ritmo: 3 } as const;
    const bloqueios: TurnoBloqueado[] = [
      { data: "2026-12-19", turno: "tarde" },
      { data: "2026-12-19", turno: "noite" },
    ];
    const doisRapidinhos = [1, 2].map(() => atividade({ data: "2026-12-19", turno: "manha" }));
    expect(encaixar({ duracao: "rapidinho" }, contexto(umDia, doisRapidinhos, bloqueios))).toEqual({
      data: "2026-12-19",
      turno: "manha",
    });
    expect(encaixar({ duracao: "turno_todo" }, contexto(umDia, doisRapidinhos, bloqueios))).toBeNull();

    const tresRapidinhos = [...doisRapidinhos, atividade({ data: "2026-12-19", turno: "manha" })];
    expect(encaixar({ duracao: "rapidinho" }, contexto(umDia, tresRapidinhos, bloqueios))).toBeNull();
  });

  it("descartadas e apagadas não ocupam lugar", () => {
    const ctx = contexto({ data_fim: "2026-12-19" }, [
      atividade({ data: "2026-12-19", turno: "manha", duracao: "turno_todo", estado: "descartada" }),
      atividade({ data: "2026-12-19", turno: "manha", apagado_em: "2026-12-10T12:00:00Z" }),
    ]);
    expect(encaixar({ duracao: "turno_todo" }, ctx)).toEqual({ data: "2026-12-19", turno: "manha" });
  });

  it("dia todo só entra em dia sem nada e sem bloqueio, e vem sem turno", () => {
    const ctx = contexto(
      { data_fim: "2026-12-21" },
      [atividade({ data: "2026-12-19", turno: "noite" })],
      [{ data: "2026-12-20", turno: "tarde" }],
    );
    expect(encaixar({ duracao: "dia_todo" }, ctx)).toEqual({ data: "2026-12-21", turno: null });
  });

  it("dia todo não entra hoje se a manhã já começou", () => {
    const agora = new Date("2026-12-19T12:00:00Z"); // 9h em São Paulo
    expect(encaixar({ duracao: "dia_todo" }, contexto({ data_fim: "2026-12-20" }, [], [], agora))).toEqual(
      { data: "2026-12-20", turno: null },
    );
  });

  it("evita o dia seguinte a um dia todo", () => {
    const ctx = contexto(
      { data_fim: "2026-12-21" },
      [atividade({ data: "2026-12-19", turno: null, duracao: "dia_todo" })],
    );
    expect(encaixar({ duracao: "rapidinho" }, ctx)).toEqual({ data: "2026-12-21", turno: "manha" });
  });

  it("viagem que já acabou: vai para Se der tempo", () => {
    const depois = new Date("2027-01-10T12:00:00Z");
    expect(encaixar({ duracao: "rapidinho" }, contexto({}, [], [], depois))).toBeNull();
  });
});

describe("O Partiu encaixa só nos turnos possíveis", () => {
  it("um programa que só faz sentido à noite vai para a noite, mesmo com a manhã livre", () => {
    expect(encaixar({ duracao: "turno_todo", categoria: "ar_livre", turnosPossiveis: ["noite"] }, contexto({}))).toEqual({
      data: "2026-12-19",
      turno: "noite",
    });
  });

  it("sem turno possível livre, vai para Se der tempo", () => {
    const noitesCheias = diasDaViagemCurta.map((data) => atividade({ data, turno: "noite", duracao: "turno_todo" }));
    const pedido = { duracao: "turno_todo" as const, turnosPossiveis: ["noite" as const] };
    expect(encaixar(pedido, contexto({ data_fim: "2026-12-20" }, noitesCheias))).toBeNull();
  });

  it("com dias pedidos, só entra num deles", () => {
    expect(encaixar({ duracao: "turno_todo", diasPossiveis: ["2026-12-20"] }, contexto({}))).toMatchObject({
      data: "2026-12-20",
    });
    const pedidoDeDiaTodo = { duracao: "dia_todo" as const, diasPossiveis: ["2026-12-20"] };
    expect(encaixar(pedidoDeDiaTodo, contexto({}))).toEqual({ data: "2026-12-20", turno: null });
  });
});

const diasDaViagemCurta = ["2026-12-19", "2026-12-20"];
