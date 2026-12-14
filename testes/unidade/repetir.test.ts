import { describe, expect, it } from "vitest";
import {
  criarIdsDaGaveta,
  montarAtividades,
  rascunhoInicial,
  type RascunhoAtividade,
} from "@/app/cronograma/dados-atividade";
import { diasQueAindaDaoParaMarcar } from "@/dominio/lugar-da-atividade";
import type { AtividadeNoPlano, TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";
import { AVISO_ULTIMO_DIA, avisoDaRepeticao, copiasDaquiParaFrente, lugaresDaRepeticao } from "@/dominio/repetir";

const FUSO = "America/Sao_Paulo";
const HOJE = "2026-12-23"; // quarta-feira
const AGORA = new Date("2026-12-23T13:00:00Z");
// Ritmo equilibrado: no máximo 2 turnos ocupados por dia.
const VIAGEM: ViagemNoPlano = { data_inicio: "2026-12-19", data_fim: "2026-12-27", ritmo: 2, fuso: FUSO };
const DIAS = diasQueAindaDaoParaMarcar(VIAGEM, AGORA); // 23/12 a 27/12

function plano(atividades: AtividadeNoPlano[] = [], bloqueados: TurnoBloqueado[] = []) {
  return { viagem: VIAGEM, atividades, bloqueados };
}

function atividade(id: string, campos: Partial<AtividadeNoPlano> = {}): AtividadeNoPlano {
  return { id, data: "2026-12-24", turno: "manha", duracao: "turno_todo", estado: "planejada", ...campos };
}

describe("os dias de Repetir todo dia", () => {
  it("vai do dia escolhido até a volta, no mesmo turno", () => {
    expect(lugaresDaRepeticao({ data: "2026-12-25", turno: "noite" }, VIAGEM.data_fim)).toEqual([
      { data: "2026-12-25", turno: "noite" },
      { data: "2026-12-26", turno: "noite" },
      { data: "2026-12-27", turno: "noite" },
    ]);
  });

  it("no último dia da viagem, sobra só ele", () => {
    expect(lugaresDaRepeticao({ data: "2026-12-27", turno: "manha" }, VIAGEM.data_fim)).toEqual([
      { data: "2026-12-27", turno: "manha" },
    ]);
  });

  it("no dia todo, as cópias também não têm turno", () => {
    const lugares = lugaresDaRepeticao({ data: "2026-12-26", turno: null }, VIAGEM.data_fim);
    expect(lugares.every((lugar) => lugar.turno === null)).toBe(true);
  });
});

describe("o aviso de Repetir todo dia", () => {
  const lugares = lugaresDaRepeticao({ data: "2026-12-23", turno: "manha" }, VIAGEM.data_fim);

  it("sem conflito, diz até quando vai", () => {
    expect(avisoDaRepeticao(lugares, "turno_todo", plano())).toEqual({
      texto: "Repete em 5 dias, até domingo, 27.",
      temConflito: false,
    });
  });

  it("nomeia os dias com o turno tomado ou acima do ritmo, e deixa salvar", () => {
    const ocupado = atividade("cheio", { data: "2026-12-24", turno: "manha" });
    const tardeENoite = [
      atividade("tarde", { data: "2026-12-26", turno: "tarde" }),
      atividade("noite", { data: "2026-12-26", turno: "noite" }),
    ];
    const bloqueio = { data: "2026-12-25", turno: "manha" as const };

    expect(avisoDaRepeticao(lugares, "turno_todo", plano([ocupado, ...tardeENoite], [bloqueio]))).toEqual({
      texto:
        "Repete em 5 dias, até domingo, 27. Em 3 deles já tem coisa marcada ou passa do ritmo " +
        "(quinta, 24, sexta, 25 e sábado, 26). Dá para salvar assim mesmo.",
      temConflito: true,
    });
  });

  it("com muitos dias, resume o resto em \"e mais\"", () => {
    const todosOcupados = lugares.map((lugar, posicao) => atividade(`dia-${posicao}`, { data: lugar.data }));
    const aviso = avisoDaRepeticao(lugares, "turno_todo", plano(todosOcupados));
    expect(aviso.texto).toContain("Em 5 deles");
    expect(aviso.texto).toContain("(quarta, 23, quinta, 24, sexta, 25 e mais 2)");
  });

  it("no último dia da viagem, avisa que não repete, sem \"Repete em 1 dias\"", () => {
    const ultimo = lugaresDaRepeticao({ data: "2026-12-27", turno: "manha" }, VIAGEM.data_fim);
    expect(avisoDaRepeticao(ultimo, "turno_todo", plano())).toEqual({ texto: AVISO_ULTIMO_DIA, temConflito: false });
  });

  it("no último dia com o turno tomado, junta o aviso do lugar", () => {
    const ultimo = lugaresDaRepeticao({ data: "2026-12-27", turno: "manha" }, VIAGEM.data_fim);
    const ocupado = atividade("cheio", { data: "2026-12-27", turno: "manha" });
    expect(avisoDaRepeticao(ultimo, "turno_todo", plano([ocupado]))).toEqual({
      texto: `${AVISO_ULTIMO_DIA} Esse turno já está cheio. Dá para salvar assim mesmo.`,
      temConflito: true,
    });
  });
});

describe("apagar ou renomear uma cópia: esta e as próximas", () => {
  const serie = "serie-cafe";
  const copias = ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"].map((data) =>
    atividade(`cafe-${data}`, { data, serie_id: serie }),
  );
  const outra = atividade("museu", { data: "2026-12-25", turno: "tarde" });

  it("leva a escolhida e as dos dias seguintes, e deixa as de antes", () => {
    const saindo = copiasDaquiParaFrente(copias[1], [...copias, outra]);
    expect(saindo.map((copia) => copia.data)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
  });

  it("não conta cópia já apagada", () => {
    const apagada = { ...copias[3], apagado_em: "2026-12-20T10:00:00Z" };
    const saindo = copiasDaquiParaFrente(copias[2], [...copias.slice(0, 3), apagada]);
    expect(saindo).toEqual([copias[2]]);
  });

  it("fora de uma série, sai só ela", () => {
    expect(copiasDaquiParaFrente(outra, [...copias, outra])).toEqual([outra]);
  });
});

describe("montar as cópias na gaveta", () => {
  let contador = 0;
  const novoId = () => `id-${++contador}`;

  function rascunho(campos: Partial<RascunhoAtividade> = {}): RascunhoAtividade {
    return { ...rascunhoInicial("2026-12-25", DIAS, HOJE, AGORA, FUSO), titulo: "Café na padaria", ...campos };
  }
  const viagem = { id: "viagem-rio", data_fim: VIAGEM.data_fim };

  it("sem repetir, monta uma só, fora de série", () => {
    const [unica, ...resto] = montarAtividades(rascunho(), { data: "2026-12-25", turno: "manha" }, {
      viagem,
      atividades: [],
      ids: criarIdsDaGaveta(novoId),
    });
    expect(resto).toEqual([]);
    expect(unica).toMatchObject({ data: "2026-12-25", turno: "manha", serie_id: null });
  });

  it("repetindo, uma cópia por dia até a volta, todas com o mesmo serie_id e ids diferentes", () => {
    const copias = montarAtividades(rascunho({ repetirTodoDia: true }), { data: "2026-12-25", turno: "manha" }, {
      viagem,
      atividades: [],
      ids: criarIdsDaGaveta(novoId),
    });
    expect(copias.map((copia) => copia.data)).toEqual(["2026-12-25", "2026-12-26", "2026-12-27"]);
    expect(new Set(copias.map((copia) => copia.serie_id)).size).toBe(1);
    expect(copias[0].serie_id).not.toBeNull();
    expect(new Set(copias.map((copia) => copia.id)).size).toBe(3);
  });

  it("cada cópia entra depois do que já está no turno dela", () => {
    const jaNoTurno = { ...atividade("almoco", { data: "2026-12-26", turno: "manha" }), ordem: 4 };
    const copias = montarAtividades(rascunho({ repetirTodoDia: true }), { data: "2026-12-25", turno: "manha" }, {
      viagem,
      atividades: [jaNoTurno],
      ids: criarIdsDaGaveta(novoId),
    });
    expect(copias.map((copia) => copia.ordem)).toEqual([0, 5, 0]);
  });

  it("no último dia da viagem, repetir dá uma só, sem série", () => {
    const copias = montarAtividades(rascunho({ repetirTodoDia: true }), { data: "2026-12-27", turno: "manha" }, {
      viagem,
      atividades: [],
      ids: criarIdsDaGaveta(novoId),
    });
    expect(copias).toHaveLength(1);
    expect(copias[0].serie_id).toBeNull();
  });

  it("no Se der tempo não repete, mesmo com a opção marcada antes", () => {
    const copias = montarAtividades(rascunho({ repetirTodoDia: true, quando: "se_der_tempo" }), null, {
      viagem,
      atividades: [],
      ids: criarIdsDaGaveta(novoId),
    });
    expect(copias).toHaveLength(1);
    expect(copias[0]).toMatchObject({ data: null, serie_id: null });
  });
});

describe("os ids da gaveta aberta", () => {
  let contador = 0;
  const novoId = () => `id-${++contador}`;
  const viagem = { id: "viagem-rio", data_fim: VIAGEM.data_fim };
  const rascunho = (campos: Partial<RascunhoAtividade> = {}): RascunhoAtividade => ({
    ...rascunhoInicial("2026-12-25", DIAS, HOJE, AGORA, FUSO),
    titulo: "Café na padaria",
    ...campos,
  });
  const lugar = { data: "2026-12-25", turno: "manha" as const };

  it("salvar de novo na mesma abertura reaproveita os ids: o que já entrou é atualizado, não duplicado", () => {
    const ids = criarIdsDaGaveta(novoId);
    const primeira = montarAtividades(rascunho({ repetirTodoDia: true }), lugar, { viagem, atividades: [], ids });
    const deNovo = montarAtividades(rascunho({ repetirTodoDia: true, titulo: "Café com pão" }), lugar, {
      viagem,
      atividades: [],
      ids,
    });
    expect(deNovo.map((copia) => copia.id)).toEqual(primeira.map((copia) => copia.id));
    expect(deNovo[0].serie_id).toBe(primeira[0].serie_id);
    expect(deNovo[0].titulo).toBe("Café com pão");
  });

  it("uma nova abertura da gaveta tem ids novos", () => {
    const primeira = montarAtividades(rascunho(), lugar, { viagem, atividades: [], ids: criarIdsDaGaveta(novoId) });
    const outra = montarAtividades(rascunho(), lugar, { viagem, atividades: [], ids: criarIdsDaGaveta(novoId) });
    expect(outra[0].id).not.toBe(primeira[0].id);
  });
});
