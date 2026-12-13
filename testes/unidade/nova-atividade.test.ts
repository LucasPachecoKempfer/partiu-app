import { describe, expect, it } from "vitest";
import {
  mensagemDeQuemEntrou,
  montarAtividade,
  ondeVaiEntrar,
  rascunhoInicial,
  temErros,
  validarRascunho,
  type RascunhoAtividade,
} from "@/app/cronograma/dados-atividade";
import { semanaEstaVazia } from "@/dominio/cronograma";
import {
  avisoDoLugar,
  diasQueAindaDaoParaMarcar,
  fraseDoLugar,
  proximaOrdem,
} from "@/dominio/lugar-da-atividade";
import type { AtividadeNoPlano, TurnoBloqueado, ViagemNoPlano } from "@/dominio/plano";
import { diasDaSemana } from "@/dominio/semana";

const FUSO = "America/Sao_Paulo";
const HOJE = "2026-12-23"; // quarta-feira
// 23/12 às 10h em São Paulo (13h UTC): a manhã de hoje já começou.
const AGORA = new Date("2026-12-23T13:00:00Z");

const VIAGEM: ViagemNoPlano = { data_inicio: "2026-12-19", data_fim: "2027-01-03", ritmo: 2, fuso: FUSO };

const DIAS = diasQueAindaDaoParaMarcar(VIAGEM, AGORA); // 23/12 a 03/01

function rascunho(campos: Partial<RascunhoAtividade> = {}): RascunhoAtividade {
  return { ...rascunhoInicial("2026-12-24", DIAS, HOJE, AGORA, FUSO), titulo: "Almoço no Bar Urca", ...campos };
}

function atividade(id: string, campos: Partial<AtividadeNoPlano & { ordem: number }> = {}) {
  return { id, data: "2026-12-24", turno: "tarde" as const, duracao: "rapidinho" as const, estado: "planejada" as const, ...campos };
}

const planoVazio = { viagem: VIAGEM, atividades: [] as AtividadeNoPlano[], bloqueados: [] as TurnoBloqueado[] };

describe("dias que ainda dão para marcar", () => {
  it("vai de hoje até a volta, sem os dias que já passaram", () => {
    expect(DIAS[0]).toBe(HOJE);
    expect(DIAS.at(-1)).toBe("2027-01-03");
    expect(DIAS).toHaveLength(12);
  });

  it("antes das férias, começa na ida", () => {
    const antes = new Date("2026-12-01T13:00:00Z");
    expect(diasQueAindaDaoParaMarcar(VIAGEM, antes)[0]).toBe("2026-12-19");
  });

  it("à 1h da manhã, o dia de ontem ainda vale (regra das 4h)", () => {
    const madrugada = new Date("2026-12-24T04:00:00Z"); // 1h do dia 24 em São Paulo
    expect(diasQueAindaDaoParaMarcar(VIAGEM, madrugada)[0]).toBe(HOJE);
  });

  it("depois das férias, não sobra nenhum", () => {
    const depois = new Date("2027-01-10T13:00:00Z");
    expect(diasQueAindaDaoParaMarcar(VIAGEM, depois)).toEqual([]);
  });
});

describe("rascunho inicial", () => {
  it("num dia que é hoje, vem com o turno de agora", () => {
    expect(rascunhoInicial(HOJE, DIAS, HOJE, AGORA, FUSO).turno).toBe("manha");
    const tarde = new Date("2026-12-23T17:00:00Z"); // 14h
    expect(rascunhoInicial(HOJE, DIAS, HOJE, tarde, FUSO).turno).toBe("tarde");
  });

  it("em outro dia, começa na manhã", () => {
    const noite = new Date("2026-12-23T23:00:00Z"); // 20h
    expect(rascunhoInicial("2026-12-24", DIAS, HOJE, noite, FUSO)).toMatchObject({
      data: "2026-12-24",
      turno: "manha",
      quando: "escolho",
      duracao: "turno_todo",
    });
  });

  it("vendo um dia que já passou, começa em hoje", () => {
    expect(rascunhoInicial("2026-12-21", DIAS, HOJE, AGORA, FUSO)).toMatchObject({ data: HOJE, turno: "manha" });
  });

  it("à 1h da manhã, vindo de um dia passado, começa em hoje e não em ontem", () => {
    const madrugada = new Date("2026-12-24T04:00:00Z"); // 1h do dia 24
    const dias = diasQueAindaDaoParaMarcar(VIAGEM, madrugada); // ainda começa no 23
    expect(rascunhoInicial("2026-12-21", dias, "2026-12-24", madrugada, FUSO).data).toBe("2026-12-24");
  });

  it("depois das férias, começa no Se der tempo", () => {
    expect(rascunhoInicial("2027-01-03", [], "2027-01-10", AGORA, FUSO).quando).toBe("se_der_tempo");
  });

  it("começa sem turno preferido", () => {
    expect(rascunho().turnoPreferido).toBeNull();
  });
});

describe("onde a atividade nova vai entrar", () => {
  const contexto = { ...planoVazio, agora: AGORA };

  it("em Eu escolho o dia, vai no dia e turno marcados", () => {
    expect(ondeVaiEntrar(rascunho({ turno: "tarde" }), contexto)).toEqual({ data: "2026-12-24", turno: "tarde" });
  });

  it("o dia todo não tem turno", () => {
    expect(ondeVaiEntrar(rascunho({ duracao: "dia_todo" }), contexto)).toEqual({ data: "2026-12-24", turno: null });
  });

  it("em O Partiu encaixa, usa a regra do encaixe (o turno que ainda não começou)", () => {
    const lugar = ondeVaiEntrar(rascunho({ quando: "encaixa", categoria: "cultura" }), contexto);
    expect(lugar).toEqual({ data: HOJE, turno: "tarde" });
  });

  it("em O Partiu encaixa sem lugar nenhum, devolve null (Se der tempo)", () => {
    const ultimoDia = new Date("2027-01-03T23:30:00Z"); // 20h30 do último dia: nada mais começa
    expect(ondeVaiEntrar(rascunho({ quando: "encaixa" }), { ...contexto, agora: ultimoDia })).toBeNull();
  });

  it("em Se der tempo, fica sem lugar, mesmo com turno livre", () => {
    expect(ondeVaiEntrar(rascunho({ quando: "se_der_tempo" }), contexto)).toBeNull();
  });
});

describe("conferir antes de salvar", () => {
  it("pede o título", () => {
    expect(validarRascunho(rascunho({ titulo: "   " })).titulo).toBe("Escreva o que você vai fazer.");
  });

  it("horário e turno precisam combinar", () => {
    const erros = validarRascunho(rascunho({ horario: "12:30", turno: "manha" }));
    expect(erros.horario).toBe("12h30 é à tarde. Mude o horário ou o turno.");
    expect(temErros(erros)).toBe(true);
  });

  it("aceita quando combinam, e no dia todo ou no encaixe o turno não conta", () => {
    expect(temErros(validarRascunho(rascunho({ horario: "12:30", turno: "tarde" })))).toBe(false);
    expect(temErros(validarRascunho(rascunho({ horario: "07:30", duracao: "dia_todo", turno: "noite" })))).toBe(false);
    expect(temErros(validarRascunho(rascunho({ horario: "20:00", quando: "encaixa", turno: "manha" })))).toBe(false);
  });
});

describe("montar a atividade para gravar", () => {
  const identificacao = { id: "id-1", viagemId: "viagem-1", ordem: 2 };

  it("leva o lugar e os campos do formulário, sem espaços sobrando", () => {
    const pronta = montarAtividade(
      rascunho({ titulo: "  Almoço  ", local: " Urca ", horario: "12:30", turno: "tarde", categoria: "comida_festa", prioridadeAlta: true }),
      { data: "2026-12-24", turno: "tarde" },
      identificacao,
    );
    expect(pronta).toMatchObject({
      id: "id-1",
      viagem_id: "viagem-1",
      titulo: "Almoço",
      local: "Urca",
      data: "2026-12-24",
      turno: "tarde",
      horario: "12:30",
      categoria: "comida_festa",
      prioridade: "alta",
      ordem: 2,
      estado: "planejada",
      turno_preferido: null,
    });
  });

  it("campos vazios viram null", () => {
    const pronta = montarAtividade(rascunho(), { data: "2026-12-24", turno: "manha" }, identificacao);
    expect(pronta).toMatchObject({ horario: null, local: null, categoria: null, prioridade: "normal" });
  });

  it("sem lugar vai para Se der tempo, e o horário vira o turno preferido", () => {
    const pronta = montarAtividade(rascunho({ horario: "20:00" }), null, identificacao);
    expect(pronta).toMatchObject({ data: null, turno: null, turno_preferido: "noite" });
  });

  it("em Se der tempo, leva o turno preferido marcado e deixa o horário de fora", () => {
    const marcada = rascunho({ quando: "se_der_tempo", turnoPreferido: "tarde", horario: "09:00" });
    expect(montarAtividade(marcada, null, identificacao)).toMatchObject({
      data: null,
      turno: null,
      turno_preferido: "tarde",
      horario: null,
    });
  });

  it("em Se der tempo, Qualquer um e o dia todo ficam sem turno preferido", () => {
    const qualquer = rascunho({ quando: "se_der_tempo", turnoPreferido: null });
    const diaTodo = rascunho({ quando: "se_der_tempo", turnoPreferido: "noite", duracao: "dia_todo" });
    expect(montarAtividade(qualquer, null, identificacao).turno_preferido).toBeNull();
    expect(montarAtividade(diaTodo, null, identificacao).turno_preferido).toBeNull();
  });

  it("o turno preferido não vale para quem tem lugar", () => {
    const pronta = montarAtividade(rascunho({ turnoPreferido: "noite" }), { data: "2026-12-24", turno: "manha" }, identificacao);
    expect(pronta.turno_preferido).toBeNull();
  });
});

describe("aviso do lugar escolhido à mão", () => {
  const quinta = "2026-12-24";

  it("lugar livre não tem aviso", () => {
    expect(avisoDoLugar({ data: quinta, turno: "tarde" }, "rapidinho", planoVazio)).toBeNull();
  });

  it("turno marcado como ocupado", () => {
    const plano = { ...planoVazio, bloqueados: [{ data: quinta, turno: "tarde" as const }] };
    expect(avisoDoLugar({ data: quinta, turno: "tarde" }, "rapidinho", plano)).toMatch(/marcado como ocupado/);
  });

  it("turno cheio para a duração pedida", () => {
    const plano = { ...planoVazio, atividades: [atividade("museu")] };
    expect(avisoDoLugar({ data: quinta, turno: "tarde" }, "rapidinho", plano)).toBeNull();
    expect(avisoDoLugar({ data: quinta, turno: "tarde" }, "turno_todo", plano)).toMatch(/já está cheio/);
  });

  it("passa do ritmo do dia", () => {
    const plano = {
      ...planoVazio,
      atividades: [atividade("praia", { turno: "manha" }), atividade("museu", { turno: "tarde" })],
    };
    expect(avisoDoLugar({ data: quinta, turno: "noite" }, "rapidinho", plano)).toBe(
      "Com ela, o dia passa do ritmo equilibrado (2 turnos por dia). Dá para salvar assim mesmo.",
    );
  });

  it("dia todo num dia que já tem coisa, ou turno num dia com dia todo", () => {
    const comMuseu = { ...planoVazio, atividades: [atividade("museu")] };
    expect(avisoDoLugar({ data: quinta, turno: null }, "dia_todo", comMuseu)).toMatch(/já tem coisa marcada/);

    const comPasseio = { ...planoVazio, atividades: [atividade("petropolis", { turno: null, duracao: "dia_todo" })] };
    expect(avisoDoLugar({ data: quinta, turno: "manha" }, "rapidinho", comPasseio)).toMatch(/programa de dia todo/);
  });
});

describe("ordem e frase do lugar", () => {
  it("a nova entra depois das que já estão no mesmo dia e turno", () => {
    const atividades = [
      atividade("a", { ordem: 0 }),
      atividade("b", { ordem: 3 }),
      atividade("outro turno", { turno: "noite", ordem: 9 }),
    ];
    expect(proximaOrdem(atividades, { data: "2026-12-24", turno: "tarde" })).toBe(4);
    expect(proximaOrdem(atividades, { data: "2026-12-24", turno: "manha" })).toBe(0);
    expect(proximaOrdem([atividade("sem dia", { data: null, turno: null, ordem: 1 })], null)).toBe(2);
  });

  it("diz o lugar como no aviso de adicionada", () => {
    expect(fraseDoLugar({ data: "2026-12-24", turno: "tarde" })).toBe("na quinta, 24, à tarde");
    expect(fraseDoLugar({ data: "2026-12-26", turno: null })).toBe("no sábado, 26, o dia todo");
    expect(fraseDoLugar(null)).toBe("em Se der tempo");
  });

  it("avisa onde entrou e em quantos dias se repete", () => {
    const lugar = { data: "2026-12-24", turno: "manha" as const };
    const cafe = { titulo: "Café na padaria" };
    expect(mensagemDeQuemEntrou([cafe], lugar)).toBe("Café na padaria entrou na quinta, 24, de manhã.");
    expect(mensagemDeQuemEntrou([cafe], null)).toBe("Café na padaria entrou em Se der tempo.");
    expect(mensagemDeQuemEntrou([cafe, cafe], lugar)).toBe(
      "Café na padaria entrou na quinta, 24, de manhã, e se repete no dia seguinte.",
    );
    expect(mensagemDeQuemEntrou([cafe, cafe, cafe], lugar)).toBe(
      "Café na padaria entrou na quinta, 24, de manhã, e se repete nos 2 dias seguintes.",
    );
  });
});

describe("semana vazia", () => {
  const semana = diasDaSemana(HOJE); // 21 a 27 de dezembro

  it("vazia sem atividade nem turno ocupado na semana", () => {
    expect(semanaEstaVazia(semana, [atividade("semana que vem", { data: "2026-12-28" })], [])).toBe(true);
    expect(semanaEstaVazia(semana, [atividade("descartada", { estado: "descartada" })], [])).toBe(true);
  });

  it("não está vazia com atividade ou turno ocupado", () => {
    expect(semanaEstaVazia(semana, [atividade("museu")], [])).toBe(false);
    expect(semanaEstaVazia(semana, [], [{ data: "2026-12-24", turno: "noite" }])).toBe(false);
  });
});
