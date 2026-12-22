import { describe, expect, it, vi } from "vitest";
import {
  comUmaGravacaoPorVez,
  criarAcoesDasOpcoes,
  type BotoesDasOpcoes,
  type GravacoesDoAssistente,
} from "@/app/assistente/acoes-das-opcoes";
import { criarUmaGravacaoPorVez } from "@/app/uma-gravacao-por-vez";
import type { IdeiaGenerica } from "@/catalogo/esquema";
import { FILTRO_VAZIO } from "@/dominio/pedido-livre";
import type { Atividade, Viagem } from "@/repositorio/tipos";
import { TERCA_DEZ_HORAS } from "../apoio/assistente";

// Os botões da lista de uma resposta do assistente, sem React: cada toque confere o plano de agora.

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

function atividade(id: string, campos: Partial<Atividade> = {}): Atividade {
  return {
    id,
    viagem_id: VIAGEM.id,
    titulo: id,
    data: "2026-12-23",
    turno: "tarde",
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
    ...campos,
  };
}

/** Um programa coberto de turno todo, que faz sentido de manhã e à tarde. */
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

const TRILHA = atividade("trilha", { ao_ar_livre: true });

/** As ações com o plano dado e tudo o que elas chamam de mentira, para conferir o que foi chamado. */
function acoesCom(atividades: Atividade[]) {
  const dependencias = {
    plano: { viagem: VIAGEM, atividades, bloqueados: [] },
    agora: TERCA_DEZ_HORAS,
    gravacoes: {
      adicionarPrograma: vi.fn<GravacoesDoAssistente["adicionarPrograma"]>(async () => {}),
      trocar: vi.fn<GravacoesDoAssistente["trocar"]>(async (sai) => [{ ...sai, data: null, turno: null }, atividade("nova")]),
      remarcar: vi.fn<GravacoesDoAssistente["remarcar"]>(async (sai) => ({ ...sai, data: null, turno: null })),
    },
    dispensarPrograma: vi.fn(),
    mostrarAviso: vi.fn(),
    mostrarErro: vi.fn(),
    limparAvisos: vi.fn(),
  };
  return { acoes: criarAcoesDasOpcoes(dependencias), ...dependencias };
}

describe("Trocar por causa da chuva", () => {
  it("limpa os avisos velhos logo antes de gravar a troca, e mostra o Desfazer", async () => {
    const { acoes, gravacoes, limparAvisos, mostrarAviso } = acoesCom([TRILHA]);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    expect(gravacoes.trocar).toHaveBeenCalledWith(
      TRILHA,
      expect.objectContaining({ titulo: "Museu", data: "2026-12-23", turno: "tarde", origem: "sugestao" }),
    );
    expect(limparAvisos.mock.invocationCallOrder[0]).toBeLessThan(gravacoes.trocar.mock.invocationCallOrder[0]);
    // O Desfazer apaga a `nova`: se fosse a que saiu, apagaria o programa original.
    expect(mostrarAviso).toHaveBeenCalledWith(
      expect.objectContaining({ desfazer: "trocar", anterior: TRILHA, nova: expect.objectContaining({ id: "nova" }) }),
    );
  });

  it("grava a versão de agora da atividade, e não a da resposta", async () => {
    const editada = { ...TRILHA, titulo: "trilha editada" };
    const { acoes, gravacoes, mostrarAviso } = acoesCom([editada]);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    expect(gravacoes.trocar).toHaveBeenCalledWith(editada, expect.anything());
    expect(mostrarAviso).toHaveBeenCalledWith(expect.objectContaining({ anterior: editada }));
  });

  it("quando a gravação falha, não mostra o Desfazer (o erro já aparece no alto)", async () => {
    const { acoes, gravacoes, mostrarAviso } = acoesCom([TRILHA]);
    gravacoes.trocar.mockResolvedValue(null);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    expect(mostrarAviso).not.toHaveBeenCalled();
  });

  it("não troca num turno que já começou", async () => {
    // Terça, 22, às 10h: a manhã de hoje já começou.
    const manhaDeHoje = { ...TRILHA, data: "2026-12-22", turno: "manha" as const };
    const { acoes, gravacoes, mostrarErro } = acoesCom([manhaDeHoje]);
    await acoes.aoTrocar({ tipo: "troca", atividade: manhaDeHoje, programa: MUSEU });
    expect(mostrarErro).toHaveBeenCalledWith('O turno de trilha já começou. Pergunte de novo "E se chover?".');
    expect(gravacoes.trocar).not.toHaveBeenCalled();
  });

  it.each([
    ["foi marcado como feito", { estado: "feita" as const }],
    ["foi para o Se der tempo", { data: null, turno: null }],
  ])("não troca um programa que %s depois da resposta, e o Desfazer anterior fica", async (_caso, mudanca) => {
    const { acoes, gravacoes, limparAvisos, mostrarErro } = acoesCom([{ ...TRILHA, ...mudanca }]);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    expect(mostrarErro).toHaveBeenCalledWith('trilha mudou desde a resposta. Pergunte de novo "E se chover?".');
    expect(gravacoes.trocar).not.toHaveBeenCalled();
    expect(limparAvisos).not.toHaveBeenCalled();
  });

  it("não troca quando o turno ganhou outro programa desde a resposta", async () => {
    const mirante = atividade("mirante", { duracao: "rapidinho", ao_ar_livre: true });
    const { acoes, gravacoes, limparAvisos, mostrarErro } = acoesCom([mirante, atividade("café", { duracao: "rapidinho" })]);
    await acoes.aoTrocar({ tipo: "troca", atividade: mirante, programa: MUSEU });
    expect(mostrarErro).toHaveBeenCalledWith('Museu não cabe mais no lugar de mirante. Pergunte de novo "E se chover?".');
    expect(gravacoes.trocar).not.toHaveBeenCalled();
    expect(limparAvisos).not.toHaveBeenCalled();
  });

  it("não troca quando a atividade foi para um turno em que o programa não faz sentido", async () => {
    const { acoes, gravacoes, mostrarErro } = acoesCom([{ ...TRILHA, turno: "noite" }]);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    expect(mostrarErro).toHaveBeenCalledWith(expect.stringMatching(/^Museu não cabe mais no lugar de trilha/));
    expect(gravacoes.trocar).not.toHaveBeenCalled();
  });
});

describe("Mover para o Se der tempo", () => {
  it("limpa os avisos velhos logo antes de gravar, e mostra o Desfazer", async () => {
    const { acoes, gravacoes, limparAvisos, mostrarAviso } = acoesCom([TRILHA]);
    await acoes.aoMover(TRILHA);
    expect(gravacoes.remarcar).toHaveBeenCalledWith(TRILHA, null);
    expect(limparAvisos.mock.invocationCallOrder[0]).toBeLessThan(gravacoes.remarcar.mock.invocationCallOrder[0]);
    expect(mostrarAviso).toHaveBeenCalledWith({
      desfazer: "voltar_como_estava",
      anterior: TRILHA,
      mensagem: "trilha foi para o Se der tempo.",
    });
  });

  it("grava a versão de agora da atividade, e não a da resposta", async () => {
    const editada = { ...TRILHA, titulo: "trilha editada" };
    const { acoes, gravacoes, mostrarAviso } = acoesCom([editada]);
    await acoes.aoMover(TRILHA);
    expect(gravacoes.remarcar).toHaveBeenCalledWith(editada, null);
    expect(mostrarAviso).toHaveBeenCalledWith(expect.objectContaining({ anterior: editada }));
  });

  it("quando a gravação falha, não mostra o Desfazer (o erro já aparece no alto)", async () => {
    const { acoes, gravacoes, mostrarAviso } = acoesCom([TRILHA]);
    gravacoes.remarcar.mockResolvedValue(null);
    await acoes.aoMover(TRILHA);
    expect(mostrarAviso).not.toHaveBeenCalled();
  });

  it.each([
    ["foi marcado como feito", [{ ...TRILHA, estado: "feita" as const }]],
    ["já está no Se der tempo", [{ ...TRILHA, data: null, turno: null }]],
    ["foi apagado", []],
  ])("não mexe num programa que %s depois da resposta", async (_caso, atividades) => {
    const { acoes, gravacoes, limparAvisos, mostrarErro } = acoesCom(atividades);
    await acoes.aoMover(TRILHA);
    expect(mostrarErro).toHaveBeenCalledWith("trilha mudou desde a resposta. Peça de novo ao assistente.");
    expect(gravacoes.remarcar).not.toHaveBeenCalled();
    expect(limparAvisos).not.toHaveBeenCalled();
  });
});

describe("Adicionar", () => {
  it("quando o pedido já não tem lugar, só mostra o erro e não grava", async () => {
    const tardeOcupada = [atividade("praia")];
    const { acoes, gravacoes, limparAvisos, mostrarErro } = acoesCom(tardeOcupada);
    const filtro = { ...FILTRO_VAZIO, dias: ["2026-12-23"], turno: "tarde" as const };
    await acoes.aoAdicionar({ tipo: "programa", filtro, programa: MUSEU, lugar: { data: "2026-12-23", turno: "tarde" } });
    expect(mostrarErro).toHaveBeenCalledWith("Museu não cabe mais no que você pediu. Peça de novo ao assistente.");
    expect(gravacoes.adicionarPrograma).not.toHaveBeenCalled();
    expect(limparAvisos).not.toHaveBeenCalled();
  });

  it("procura o lugar de novo no plano de agora, em vez de usar o da resposta", async () => {
    const tardeOcupada = [atividade("praia")];
    const { acoes, gravacoes } = acoesCom(tardeOcupada);
    const filtro = { ...FILTRO_VAZIO, dias: ["2026-12-23"] };
    await acoes.aoAdicionar({ tipo: "programa", filtro, programa: MUSEU, lugar: { data: "2026-12-23", turno: "tarde" } });
    expect(gravacoes.adicionarPrograma).toHaveBeenCalledWith(MUSEU, { data: "2026-12-23", turno: "manha" });
  });

  it("com lugar, grava pelo adicionarPrograma, que limpa os avisos ele mesmo", async () => {
    const { acoes, gravacoes } = acoesCom([]);
    const filtro = { ...FILTRO_VAZIO, dias: ["2026-12-23"], turno: "tarde" as const };
    await acoes.aoAdicionar({ tipo: "programa", filtro, programa: MUSEU, lugar: { data: "2026-12-23", turno: "tarde" } });
    expect(gravacoes.adicionarPrograma).toHaveBeenCalledWith(MUSEU, { data: "2026-12-23", turno: "tarde" });
  });
});

describe("um toque por vez na lista", () => {
  const SUGERIDO = { tipo: "programa" as const, filtro: FILTRO_VAZIO, programa: MUSEU, lugar: { data: "2026-12-23", turno: "tarde" as const } };

  function botoesFalsos() {
    return {
      aoAdicionar: vi.fn<BotoesDasOpcoes["aoAdicionar"]>(async () => {}),
      aoDispensar: vi.fn<BotoesDasOpcoes["aoDispensar"]>(),
      aoTrocar: vi.fn<BotoesDasOpcoes["aoTrocar"]>(async () => {}),
      aoMover: vi.fn<BotoesDasOpcoes["aoMover"]>(async () => {}),
    };
  }

  it("Adicionar, Trocar e Mover não gravam com outra gravação no meio", async () => {
    const botoes = botoesFalsos();
    const trava = criarUmaGravacaoPorVez(() => {});
    let terminar: () => void = () => {};
    const outraGravacao = trava.gravar(() => new Promise<void>((resolver) => (terminar = resolver)));
    const acoes = comUmaGravacaoPorVez(botoes, trava.gravar, true);

    await acoes.aoAdicionar(SUGERIDO);
    await acoes.aoTrocar({ tipo: "troca", atividade: TRILHA, programa: MUSEU });
    await acoes.aoMover(TRILHA);
    expect(botoes.aoAdicionar).not.toHaveBeenCalled();
    expect(botoes.aoTrocar).not.toHaveBeenCalled();
    expect(botoes.aoMover).not.toHaveBeenCalled();

    terminar();
    await outraGravacao;
    await acoes.aoAdicionar(SUGERIDO);
    expect(botoes.aoAdicionar).toHaveBeenCalledWith(SUGERIDO);
  });

  it("o Adicionar só termina quando a gravação volta", async () => {
    let terminar: () => void = () => {};
    const botoes = { ...botoesFalsos(), aoAdicionar: vi.fn(() => new Promise<void>((resolver) => (terminar = resolver))) };
    const acoes = comUmaGravacaoPorVez(botoes, criarUmaGravacaoPorVez(() => {}).gravar, false);
    let terminou = false;
    const adicionando = acoes.aoAdicionar(SUGERIDO).then(() => (terminou = true));
    await new Promise((resolver) => setTimeout(resolver, 0));
    expect(terminou).toBe(false);
    terminar();
    await adicionando;
    expect(terminou).toBe(true);
  });

  it("o x não grava no plano e não espera, e o gravando chega aos botões", () => {
    const botoes = botoesFalsos();
    const trava = criarUmaGravacaoPorVez(() => {});
    void trava.gravar(() => new Promise<void>(() => {}));
    const acoes = comUmaGravacaoPorVez(botoes, trava.gravar, true);
    acoes.aoDispensar(MUSEU);
    expect(botoes.aoDispensar).toHaveBeenCalledWith(MUSEU);
    expect(acoes.gravando).toBe(true);
  });
});
