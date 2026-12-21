import { describe, expect, it } from "vitest";
import { diasEntre } from "@/dominio/datas";
import { perguntaProativa } from "@/dominio/perguntas-proativas";
import { atividade, contexto, DEPOIS_DAS_FERIAS, VIAGEM } from "../apoio/assistente";

/** Quarta, 23, às 10h em Brasília: a véspera da ceia de Natal. */
const QUARTA_DEZ_HORAS = new Date("2026-12-23T13:00:00Z");

describe("perguntas proativas", () => {
  it("na véspera da ceia de Natal, oferece deixar a tarde livre", () => {
    expect(perguntaProativa(contexto([], { agora: QUARTA_DEZ_HORAS }))).toEqual({
      id: "deixar_livre:2026-12-24",
      tipo: "deixar_livre",
      texto: "Amanhã tem a ceia de Natal. Quer que eu deixe a tarde livre para os preparativos?",
      data: "2026-12-24",
      turno: "tarde",
      motivo: "Preparativos da ceia de Natal",
    });
  });

  it("com a tarde do dia 24 já ocupada, passa para o Réveillon", () => {
    const tardeOcupada = [atividade("passeio", "2026-12-24", "tarde")];
    expect(perguntaProativa(contexto(tardeOcupada, { agora: QUARTA_DEZ_HORAS }))).toMatchObject({
      id: "deixar_livre:2026-12-31",
      texto: "Quinta, 31, é Réveillon. Quer que eu deixe a tarde livre para os preparativos?",
    });
  });

  it("um dia acima do ritmo pede para mover algum programa", () => {
    const dispensadas = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31"]);
    const diaCheio = [
      atividade("praia", "2026-12-26", "manha"),
      atividade("museu", "2026-12-26", "tarde"),
      atividade("show", "2026-12-26", "noite"),
    ];
    expect(perguntaProativa(contexto(diaCheio), dispensadas)).toEqual({
      id: "acima_do_ritmo:2026-12-26",
      tipo: "acima_do_ritmo",
      texto:
        "Sábado, 26, está com mais programas que o seu ritmo (2 turnos por dia). Quer mover algum para o Se der tempo?",
      data: "2026-12-26",
    });
  });

  it("um passeio de dia todo sozinho cabe em qualquer ritmo, como no rascunho", () => {
    const dispensadas = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31"]);
    const tranquilo = { ...VIAGEM, ritmo: 1 as const };
    const cataratas = [atividade("cataratas", "2026-12-26", null, { duracao: "dia_todo" })];
    // Sem as perguntas de dia vazio, a do ritmo seria a única que sobra, se o dia 26 contasse.
    for (const data of diasEntre("2026-12-22", "2026-12-31")) dispensadas.add(`dia_vazio:${data}`);
    expect(perguntaProativa(contexto(cataratas, { viagem: tranquilo }), dispensadas)).toBeNull();
  });

  it("um passeio de dia todo com mais um programa no mesmo dia passa do ritmo", () => {
    const dispensadas = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31"]);
    const diaCheio = [
      atividade("cataratas", "2026-12-26", null, { duracao: "dia_todo" }),
      atividade("jantar", "2026-12-26", "noite"),
    ];
    expect(perguntaProativa(contexto(diaCheio), dispensadas)?.id).toBe("acima_do_ritmo:2026-12-26");
  });

  it("um dia sem nada marcado pede uma sugestão", () => {
    const dispensadas = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31"]);
    expect(perguntaProativa(contexto(), dispensadas)).toMatchObject({
      id: "dia_vazio:2026-12-22",
      tipo: "dia_vazio",
      texto: "Hoje está sem nada marcado. Quer uma sugestão?",
    });
  });

  it("a pergunta dispensada não volta, e a próxima entra no lugar dela", () => {
    const dispensadas = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31", "dia_vazio:2026-12-22"]);
    expect(perguntaProativa(contexto(), dispensadas)?.id).toBe("dia_vazio:2026-12-23");
  });

  it("depois das férias, não pergunta nada", () => {
    expect(perguntaProativa(contexto([], { agora: DEPOIS_DAS_FERIAS }))).toBeNull();
  });
});
