import { describe, expect, it } from "vitest";
import {
  aberturaDaConversa,
  cabeNaTroca,
  diasComTurnoLivre,
  opcoesParaOPedido,
  trocasParaChuva,
  turnosParaDeixarLivre,
} from "@/dominio/assistente";
import { diasEntre } from "@/dominio/datas";
import { FILTRO_VAZIO, type FiltroDoPedido } from "@/dominio/pedido-livre";
import {
  ANTES_DAS_FERIAS,
  atividade,
  catalogo,
  contexto,
  DEPOIS_DAS_FERIAS,
  programa,
  VIAGEM,
} from "../apoio/assistente";

function filtro(campos: Partial<FiltroDoPedido>): FiltroDoPedido {
  return { ...FILTRO_VAZIO, ...campos };
}

const ids = (opcoes: { programa: { id: string } }[]) => opcoes.map((opcao) => opcao.programa.id);

describe("opções para um pedido", () => {
  it("traz até três programas do tipo e do preço pedidos, no dia e no turno pedidos", () => {
    const programas = [
      programa("museu"),
      programa("praia", { categoria: "ar_livre", ao_ar_livre: true }),
      programa("teatro", { preco: "mais_de_100" }),
      programa("galeria", { preco: "de_graca" }),
      programa("biblioteca", { preco: "de_graca" }),
      programa("centro cultural", { preco: "de_graca" }),
    ];
    const pedido = filtro({ dias: ["2026-12-28"], turno: "noite", categoria: "cultura", preco: "barato" });
    const opcoes = opcoesParaOPedido(pedido, contexto(), catalogo(programas));

    expect(ids(opcoes)).toEqual(["museu", "galeria", "biblioteca"]);
    for (const opcao of opcoes) expect(opcao.lugar).toEqual({ data: "2026-12-28", turno: "noite" });
  });

  it("são alternativas: as três podem ir para o mesmo turno", () => {
    const opcoes = opcoesParaOPedido(
      filtro({ dias: ["2026-12-28"], turno: "tarde" }),
      contexto(),
      catalogo([programa("um"), programa("dois"), programa("três")]),
    );
    expect(opcoes.map((opcao) => opcao.lugar.turno)).toEqual(["tarde", "tarde", "tarde"]);
  });

  it("pula o que já está no plano, o dispensado e o que a resposta anterior mostrou", () => {
    const noPlano = atividade("plano", "2026-12-23", "manha", { sugestao_id: "no plano" });
    const opcoes = opcoesParaOPedido(
      FILTRO_VAZIO,
      contexto([noPlano]),
      catalogo([programa("no plano"), programa("dispensado"), programa("mostrado"), programa("novo")], ["dispensado"]),
      new Set(["mostrado"]),
    );
    expect(ids(opcoes)).toEqual(["novo"]);
  });

  it("só põe o programa num turno em que ele faz sentido", () => {
    const samba = programa("samba", { turnos: ["noite"] });
    expect(opcoesParaOPedido(filtro({ turno: "manha" }), contexto(), catalogo([samba]))).toEqual([]);
    const [opcao] = opcoesParaOPedido(filtro({ dias: ["2026-12-28"] }), contexto(), catalogo([samba]));
    expect(opcao.lugar.turno).toBe("noite");
  });

  it("um programa de dia todo não entra num pedido de um turno", () => {
    const passeio = programa("ilha", { duracao: "dia_todo", turnos: [] });
    expect(opcoesParaOPedido(filtro({ turno: "manha" }), contexto(), catalogo([passeio]))).toEqual([]);
    expect(ids(opcoesParaOPedido(FILTRO_VAZIO, contexto(), catalogo([passeio])))).toEqual(["ilha"]);
  });

  it("quem pede praia vê as praias antes das outras coisas ao ar livre", () => {
    const programas = [
      programa("trilha", { categoria: "ar_livre", gostos: ["trilha"] }),
      programa("praia", { categoria: "ar_livre", gostos: ["praia"] }),
    ];
    const opcoes = opcoesParaOPedido(filtro({ categoria: "ar_livre", gosto: "praia" }), contexto(), catalogo(programas));
    expect(ids(opcoes)).toEqual(["praia", "trilha"]);
  });

  it("sem dia pedido, fica dentro do ritmo; com dia pedido, a pessoa decide", () => {
    // Todos os dias com dois turnos ocupados: o ritmo Equilibrado está no teto.
    const cheio = diasEntre("2026-12-22", VIAGEM.data_fim).flatMap((data) => [
      atividade(`${data} manhã`, data, "manha"),
      atividade(`${data} tarde`, data, "tarde"),
    ]);
    const museu = [programa("museu")];
    expect(opcoesParaOPedido(FILTRO_VAZIO, contexto(cheio), catalogo(museu))).toEqual([]);
    const [opcao] = opcoesParaOPedido(filtro({ dias: ["2026-12-28"] }), contexto(cheio), catalogo(museu));
    expect(opcao.lugar).toEqual({ data: "2026-12-28", turno: "noite" });
  });

  it("um programa pedido pelo nome aparece mesmo dispensado, mas não se já está no plano", () => {
    const pedido = filtro({ programaId: "arpoador" });
    expect(ids(opcoesParaOPedido(pedido, contexto(), catalogo([programa("arpoador")], ["arpoador"])))).toEqual([
      "arpoador",
    ]);
    const noPlano = atividade("pôr do sol", "2026-12-23", "tarde", { sugestao_id: "arpoador" });
    expect(opcoesParaOPedido(pedido, contexto([noPlano]), catalogo([programa("arpoador")]))).toEqual([]);
  });
});

describe("dias com turno livre", () => {
  it("pula o turno que já começou, o bloqueado e o que passaria do ritmo", () => {
    const plano = contexto(
      [atividade("praia", "2026-12-23", "manha"), atividade("museu", "2026-12-23", "tarde")],
      { bloqueados: [{ data: "2026-12-24", turno: "tarde" }] },
    );
    const [hoje, amanha, quinta] = diasComTurnoLivre(plano);
    expect(hoje).toEqual({ data: "2026-12-22", turnos: ["tarde", "noite"] });
    // Dia 23 já tem dois turnos: com o ritmo Equilibrado, não sobra turno livre.
    expect(amanha).toEqual({ data: "2026-12-24", turnos: ["manha", "noite"] });
    expect(quinta.data).toBe("2026-12-25");
  });

  it("deixar um turno livre vale só para turno vazio, sem olhar o ritmo", () => {
    const plano = contexto([atividade("praia", "2026-12-23", "manha"), atividade("museu", "2026-12-23", "tarde")]);
    expect(turnosParaDeixarLivre("2026-12-23", plano)).toEqual(["noite"]);
    expect(turnosParaDeixarLivre("2026-12-22", plano)).toEqual(["tarde", "noite"]);
  });
});

describe("e se chover", () => {
  it("troca cada programa ao ar livre por um coberto do mesmo turno, sem repetir", () => {
    const plano = contexto([
      atividade("praia", "2026-12-23", "manha", { ao_ar_livre: true }),
      atividade("trilha", "2026-12-23", "tarde", { ao_ar_livre: true }),
      atividade("museu marcado", "2026-12-23", "noite", { ao_ar_livre: false }),
    ]);
    const trocas = trocasParaChuva(
      "2026-12-23",
      plano,
      catalogo([
        programa("caminhada", { ao_ar_livre: true }),
        programa("aquário", { turnos: ["manha", "tarde"] }),
        programa("cinema", { turnos: ["tarde"] }),
      ]),
    );
    expect(trocas.map((troca) => [troca.atividade.id, troca.programa.id])).toEqual([
      ["praia", "aquário"],
      ["trilha", "cinema"],
    ]);
  });

  it("não mexe no que já começou", () => {
    const plano = contexto([atividade("praia", "2026-12-22", "manha", { ao_ar_livre: true })]);
    expect(trocasParaChuva("2026-12-22", plano, catalogo([programa("aquário")]))).toEqual([]);
  });

  it("num turno com mais coisa, troca o rapidinho ao ar livre só por outro rapidinho", () => {
    const rapidinho = { duracao: "rapidinho" as const };
    const plano = contexto([
      atividade("mirante", "2026-12-23", "manha", { ...rapidinho, ao_ar_livre: true }),
      atividade("café", "2026-12-23", "manha", rapidinho),
    ]);
    const trocas = trocasParaChuva(
      "2026-12-23",
      plano,
      catalogo([programa("museu grande"), programa("livraria", rapidinho)]),
    );
    expect(trocas.map((troca) => [troca.atividade.id, troca.programa.id])).toEqual([["mirante", "livraria"]]);
  });
});

describe("cabe na troca", () => {
  const rapidinho = { duracao: "rapidinho" as const };
  const museu = programa("museu");
  const livraria = programa("livraria", rapidinho);

  it("o programa que entra usa as vagas livres e as de quem sai", () => {
    const sozinho = atividade("mirante", "2026-12-23", "manha", { ...rapidinho, ao_ar_livre: true });
    const plano = contexto([sozinho]);
    expect(cabeNaTroca({ ...sozinho, data: "2026-12-23", turno: "manha" }, museu, plano)).toBe(true);
  });

  it("um turno todo não entra no lugar de um rapidinho com outro rapidinho do lado", () => {
    const mirante = atividade("mirante", "2026-12-23", "manha", { ...rapidinho, ao_ar_livre: true });
    const plano = contexto([mirante, atividade("café", "2026-12-23", "manha", rapidinho)]);
    const sai = { ...mirante, data: "2026-12-23", turno: "manha" as const };
    expect(cabeNaTroca(sai, museu, plano)).toBe(false);
    expect(cabeNaTroca(sai, livraria, plano)).toBe(true);
  });

  it("no lugar de um turno todo, cabe qualquer programa de um turno", () => {
    const trilha = atividade("trilha", "2026-12-23", "tarde", { ao_ar_livre: true });
    const sai = { ...trilha, data: "2026-12-23", turno: "tarde" as const };
    expect(cabeNaTroca(sai, museu, contexto([trilha]))).toBe(true);
    expect(cabeNaTroca(sai, livraria, contexto([trilha]))).toBe(true);
  });

  it("nunca troca por um programa de dia todo", () => {
    const trilha = atividade("trilha", "2026-12-23", "tarde", { ao_ar_livre: true });
    const sai = { ...trilha, data: "2026-12-23", turno: "tarde" as const };
    expect(cabeNaTroca(sai, programa("cataratas", { duracao: "dia_todo" }), contexto([trilha]))).toBe(false);
  });
});

describe("abertura da conversa", () => {
  it("durante as férias, oferece o turno livre de hoje", () => {
    expect(aberturaDaConversa(contexto())).toBe("Hoje à tarde está livre. Quer uma ideia?");
  });

  it("antes das férias, mostra a contagem", () => {
    expect(aberturaDaConversa(contexto([], { agora: ANTES_DAS_FERIAS }))).toBe(
      "Faltam 11 dias para as férias. Posso sugerir programas para os turnos livres.",
    );
  });

  it("com hoje cheio, oferece os próximos dias", () => {
    const hojeCheio = [atividade("museu", "2026-12-22", "tarde"), atividade("show", "2026-12-22", "noite")];
    expect(aberturaDaConversa(contexto(hojeCheio))).toBe("Hoje já está planejado. Quer olhar os próximos dias?");
  });

  it("à noite, com os turnos de hoje começados, não diz que hoje está planejado", () => {
    const tercaVinteHoras = new Date("2026-12-22T23:00:00Z");
    expect(aberturaDaConversa(contexto([], { agora: tercaVinteHoras }))).toBe(
      "O dia de hoje já está no fim. Quer olhar os próximos dias?",
    );
  });

  it("depois das férias, não oferece nada", () => {
    expect(aberturaDaConversa(contexto([], { agora: DEPOIS_DAS_FERIAS }))).toContain("As férias acabaram");
  });
});
