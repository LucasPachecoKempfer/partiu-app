import { describe, expect, it } from "vitest";
import { atividadesDoDia, ondeRemarcar, progressoDoDia, quandoEstava } from "@/dominio/cronograma";
import type { AtividadeNoPlano } from "@/dominio/plano";

const HOJE = "2026-12-23"; // quarta-feira

type Atividade = AtividadeNoPlano & { titulo: string; ordem?: number };

function atividade(titulo: string, campos: Partial<Atividade> = {}): Atividade {
  return {
    id: titulo,
    titulo,
    data: HOJE,
    turno: "tarde",
    duracao: "turno_todo",
    estado: "planejada",
    ...campos,
  };
}

const titulos = (lista: Atividade[]) => lista.map((item) => item.titulo);

describe("atividades do dia", () => {
  const surfe = atividade("Aula de surfe", { turno: "manha", horario: "08:00", estado: "feita" });
  const museu = atividade("Museu do Amanhã", { horario: "15:00", duracao: "rapidinho" });
  const sorvete = atividade("Sorvete", { duracao: "rapidinho", ordem: 2 });
  const almoco = atividade("Almoço", { horario: "13:00", duracao: "rapidinho" });
  const filme = atividade("Noite de filme", { turno: "noite" });
  const ilhaGrande = atividade("Ilha Grande", { turno: null, duracao: "dia_todo", data: "2026-12-24" });
  const descartada = atividade("Desisti", { estado: "descartada" });
  const apagada = atividade("Apagada", { apagado_em: "2026-12-22T10:00:00Z" });
  const outroDia = atividade("Outro dia", { data: "2026-12-25" });
  const todas = [surfe, museu, sorvete, almoco, filme, ilhaGrande, descartada, apagada, outroDia];

  it("separa por turno e ordena pelo horário, sem horário por último", () => {
    const dia = atividadesDoDia(todas, HOJE);
    expect(titulos(dia.porTurno.manha)).toEqual(["Aula de surfe"]);
    expect(titulos(dia.porTurno.tarde)).toEqual(["Almoço", "Museu do Amanhã", "Sorvete"]);
    expect(titulos(dia.porTurno.noite)).toEqual(["Noite de filme"]);
    expect(dia.diaTodo).toEqual([]);
  });

  it("com dia e sem turno fica à parte, sem virar dia todo", () => {
    const semTurno = atividade("Sem turno", { turno: null, duracao: "rapidinho" });
    const dia = atividadesDoDia([semTurno], HOJE);
    expect(titulos(dia.semTurno)).toEqual(["Sem turno"]);
    expect(dia.diaTodo).toEqual([]);
  });

  it("o dia todo fica separado dos turnos", () => {
    const dia = atividadesDoDia(todas, "2026-12-24");
    expect(titulos(dia.diaTodo)).toEqual(["Ilha Grande"]);
    expect(dia.porTurno.manha).toEqual([]);
  });

  it("conta as feitas do dia, sem descartadas e apagadas", () => {
    expect(progressoDoDia(atividadesDoDia(todas, HOJE))).toEqual({ feitas: 1, total: 5 });
  });
});

describe("cartão Ficou para trás", () => {
  it("diz quando a atividade estava marcada", () => {
    expect(quandoEstava("2026-12-22", "noite", HOJE)).toBe("ontem à noite");
    expect(quandoEstava("2026-12-20", "manha", HOJE)).toBe("no domingo de manhã");
    expect(quandoEstava("2026-12-17", "tarde", HOJE)).toBe("na quinta à tarde");
    expect(quandoEstava("2026-12-14", null, HOJE)).toBe("em 14 de dezembro");
  });
});


describe("remarcar o que ficou para trás", () => {
  const AMANHA = "2026-12-24";
  const viagem = { data_inicio: "2026-12-19", data_fim: "2027-01-03", ritmo: 2 as const, fuso: "America/Sao_Paulo" };
  const leitura = atividade("Ler o livro", { data: "2026-12-22", turno: "tarde", estado: "ficou_para_tras" });

  function onde(outras: Atividade[], bloqueados: { data: string; turno: "manha" | "tarde" | "noite" }[] = [], hoje = HOJE) {
    return ondeRemarcar(leitura, { viagem, atividades: [leitura, ...outras], bloqueados, hoje });
  }

  it("vai para amanhã no mesmo turno quando cabe", () => {
    expect(onde([])).toEqual({ data: AMANHA, turno: "tarde" });
  });

  it("turno ocupado ou cheio: tenta os outros turnos de amanhã", () => {
    expect(onde([], [{ data: AMANHA, turno: "tarde" }])).toEqual({ data: AMANHA, turno: "manha" });
    const tardeCheia = atividade("Passeio", { data: AMANHA, turno: "tarde" });
    expect(onde([tardeCheia])).toEqual({ data: AMANHA, turno: "manha" });
  });

  it("não passa do ritmo: com 2 turnos já usados, só cabe num deles", () => {
    const manha = atividade("Praia", { data: AMANHA, turno: "manha", duracao: "rapidinho" });
    const noite = atividade("Jantar", { data: AMANHA, turno: "noite", duracao: "rapidinho" });
    const rapida = { ...leitura, duracao: "rapidinho" as const };
    const plano = { viagem, atividades: [rapida, manha, noite], bloqueados: [], hoje: HOJE };
    expect(ondeRemarcar(rapida, plano)).toEqual({ data: AMANHA, turno: "manha" }); // a tarde abriria um 3º turno
  });

  it("amanhã sem lugar, ou no último dia: vai para Se der tempo", () => {
    const diaTodoAmanha = atividade("Ilha Grande", { data: AMANHA, turno: null, duracao: "dia_todo" });
    expect(onde([diaTodoAmanha])).toBeNull();
    expect(onde([], [], "2027-01-03")).toBeNull();
  });

  it("dia todo só cabe em dia inteiro livre", () => {
    const passeio = atividade("Passeio", { data: "2026-12-22", turno: null, duracao: "dia_todo" });
    const plano = { viagem, bloqueados: [], hoje: HOJE };
    expect(ondeRemarcar(passeio, { ...plano, atividades: [passeio] })).toEqual({ data: AMANHA, turno: null });
    const jantar = atividade("Jantar", { data: AMANHA, turno: "noite", duracao: "rapidinho" });
    expect(ondeRemarcar(passeio, { ...plano, atividades: [passeio, jantar] })).toBeNull();
  });
});
