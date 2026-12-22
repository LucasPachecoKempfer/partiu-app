import { describe, expect, it, vi } from "vitest";
import {
  desfazerAviso,
  tocarNoDesfazer,
  type AvisoComDesfazer,
  type GravacoesDoDesfazer,
} from "@/app/aviso-com-desfazer";
import { criarUmaGravacaoPorVez } from "@/app/uma-gravacao-por-vez";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";

// O que cada Desfazer do aviso grava, sem React.

function atividade(id: string, campos: Partial<Atividade> = {}): Atividade {
  return {
    id,
    viagem_id: "viagem",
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

const BLOQUEIO: TurnoBloqueado = { id: "bloqueio", viagem_id: "viagem", data: "2026-12-23", turno: "noite", motivo: null };

function gravacoesQue({ apagarDaCerto = true, voltarDaCerto = true } = {}) {
  return {
    voltarComoEstava: vi.fn<GravacoesDoDesfazer["voltarComoEstava"]>(async (anterior) => (voltarDaCerto ? anterior : null)),
    apagar: vi.fn<GravacoesDoDesfazer["apagar"]>(async () => apagarDaCerto),
    desbloquearTurno: vi.fn<GravacoesDoDesfazer["desbloquearTurno"]>(async () => {}),
  };
}

describe("desfazer a troca de chuva", () => {
  const trilha = atividade("Trilha", { ao_ar_livre: true });
  const museu = atividade("Museu");
  const aviso = { desfazer: "trocar" as const, anterior: trilha, nova: museu, mensagem: "" };

  it("primeiro tira o coberto e depois volta o ao ar livre ao turno", async () => {
    const gravacoes = gravacoesQue();
    await expect(desfazerAviso(aviso, gravacoes)).resolves.toBeNull();
    expect(gravacoes.apagar).toHaveBeenCalledWith(["Museu"]);
    expect(gravacoes.voltarComoEstava).toHaveBeenCalledWith(trilha);
    const [ordemDoApagar] = gravacoes.apagar.mock.invocationCallOrder;
    const [ordemDaVolta] = gravacoes.voltarComoEstava.mock.invocationCallOrder;
    expect(ordemDoApagar).toBeLessThan(ordemDaVolta);
  });

  it("se o coberto não sai, o ao ar livre não volta: os dois nunca ficam no mesmo turno", async () => {
    const gravacoes = gravacoesQue({ apagarDaCerto: false });
    await expect(desfazerAviso(aviso, gravacoes)).resolves.toBeNull();
    expect(gravacoes.voltarComoEstava).not.toHaveBeenCalled();
  });

  it("se o coberto sai mas o ao ar livre não volta, diz onde ele ficou", async () => {
    const gravacoes = gravacoesQue({ voltarDaCerto: false });
    await expect(desfazerAviso(aviso, gravacoes)).resolves.toBe(
      "Museu saiu, mas não deu para voltar Trilha para o turno: ele continua no Se der tempo.",
    );
  });
});

describe("os outros Desfazer", () => {
  it("voltar como estava grava a versão de antes", async () => {
    const gravacoes = gravacoesQue();
    const anterior = atividade("passeio", { data: null, turno: null });
    await desfazerAviso({ desfazer: "voltar_como_estava", anterior, mensagem: "" }, gravacoes);
    expect(gravacoes.voltarComoEstava).toHaveBeenCalledWith(anterior);
  });

  it("apagar tira tudo o que entrou", async () => {
    const gravacoes = gravacoesQue();
    await desfazerAviso({ desfazer: "apagar", salvas: [atividade("um"), atividade("dois")], mensagem: "" }, gravacoes);
    expect(gravacoes.apagar).toHaveBeenCalledWith(["um", "dois"]);
  });

  it("desbloquear libera o turno", async () => {
    const gravacoes = gravacoesQue();
    await desfazerAviso({ desfazer: "desbloquear", bloqueio: BLOQUEIO, mensagem: "" }, gravacoes);
    expect(gravacoes.desbloquearTurno).toHaveBeenCalledWith("bloqueio");
  });

  it("a volta à versão de antes que dá certo não mostra mensagem nenhuma", async () => {
    const anterior = atividade("Passeio de barco");
    await expect(desfazerAviso({ desfazer: "voltar_como_estava", anterior, mensagem: "" }, gravacoesQue())).resolves.toBeNull();
  });

  it("a volta que falha diz que a atividade ficou onde está: o Desfazer já saiu da tela", async () => {
    const gravacoes = gravacoesQue({ voltarDaCerto: false });
    const anterior = atividade("Passeio de barco");
    await expect(desfazerAviso({ desfazer: "voltar_como_estava", anterior, mensagem: "" }, gravacoes)).resolves.toBe(
      "Não deu para desfazer: Passeio de barco continua onde está agora.",
    );
  });

  it("o apagar que falha já mostra o próprio erro: nenhuma mensagem a mais", async () => {
    const gravacoes = gravacoesQue({ apagarDaCerto: false });
    await expect(desfazerAviso({ desfazer: "apagar", salvas: [atividade("passeio")], mensagem: "" }, gravacoes)).resolves.toBeNull();
  });
});

/** Uma gravação que só volta quando o teste mandar. */
function gravacaoPendente() {
  let terminar: () => void = () => {};
  const promessa = new Promise<void>((resolver) => {
    terminar = resolver;
  });
  return { promessa, terminar: () => terminar() };
}

const esperarAFila = () => new Promise((resolver) => setTimeout(resolver, 0));

// O Desfazer roda dentro da trava de um toque por vez: se terminasse antes da gravação, a trava
// soltaria cedo, e um segundo toque gravaria em cima de um plano velho.
describe("cada Desfazer só termina quando a gravação volta", () => {
  const casos: [string, AvisoComDesfazer, keyof GravacoesDoDesfazer][] = [
    ["voltar como estava", { desfazer: "voltar_como_estava", anterior: atividade("um"), mensagem: "" }, "voltarComoEstava"],
    ["apagar", { desfazer: "apagar", salvas: [atividade("um")], mensagem: "" }, "apagar"],
    ["a volta da troca", { desfazer: "trocar", anterior: atividade("um"), nova: atividade("dois"), mensagem: "" }, "voltarComoEstava"],
    ["desbloquear", { desfazer: "desbloquear", bloqueio: BLOQUEIO, mensagem: "" }, "desbloquearTurno"],
  ];

  it.each(casos)("%s", async (_nome, aviso, aGravacaoQueDemora) => {
    const pendente = gravacaoPendente();
    const gravacoes: GravacoesDoDesfazer = {
      ...gravacoesQue(),
      [aGravacaoQueDemora]: vi.fn(() => pendente.promessa.then(() => atividade("um"))),
    };
    let terminou = false;
    const desfazendo = desfazerAviso(aviso, gravacoes).then(() => {
      terminou = true;
    });
    await esperarAFila();
    expect(terminou).toBe(false);
    pendente.terminar();
    await desfazendo;
    expect(terminou).toBe(true);
  });
});

describe("o toque no Desfazer", () => {
  const aviso: AvisoComDesfazer = { desfazer: "apagar", salvas: [atividade("passeio")], mensagem: "" };

  function telaFalsa() {
    return { esconderAviso: vi.fn(), mostrarErro: vi.fn<(mensagem: string | null) => void>() };
  }

  it("tira da tela o aviso e o erro velho, que esconderia a falha deste Desfazer, e desfaz", async () => {
    const tela = telaFalsa();
    const gravacoes = gravacoesQue();
    await tocarNoDesfazer(aviso, criarUmaGravacaoPorVez(() => {}), tela, gravacoes);
    expect(tela.esconderAviso).toHaveBeenCalled();
    expect(tela.mostrarErro).toHaveBeenCalledWith(null);
    expect(gravacoes.apagar).toHaveBeenCalledWith(["passeio"]);
    const [ordemDaLimpeza] = tela.mostrarErro.mock.invocationCallOrder;
    const [ordemDaGravacao] = gravacoes.apagar.mock.invocationCallOrder;
    expect(ordemDaLimpeza).toBeLessThan(ordemDaGravacao);
  });

  it("com outra gravação no meio, não faz nada e o aviso fica para tentar depois", async () => {
    const tela = telaFalsa();
    const gravacoes = gravacoesQue();
    const trava = criarUmaGravacaoPorVez(() => {});
    const pendente = gravacaoPendente();
    const outraGravacao = trava.gravar(() => pendente.promessa);

    await tocarNoDesfazer(aviso, trava, tela, gravacoes);
    expect(tela.esconderAviso).not.toHaveBeenCalled();
    expect(tela.mostrarErro).not.toHaveBeenCalled();
    expect(gravacoes.apagar).not.toHaveBeenCalled();

    pendente.terminar();
    await outraGravacao;
  });

  it("o aviso sai na hora do toque e a trava fica presa até o Desfazer voltar", async () => {
    const trava = criarUmaGravacaoPorVez(() => {});
    const pendente = gravacaoPendente();
    const gravacoes = { ...gravacoesQue(), apagar: vi.fn(() => pendente.promessa.then(() => true)) };
    const tela = telaFalsa();
    const desfazendo = tocarNoDesfazer(aviso, trava, tela, gravacoes);
    expect(tela.esconderAviso).toHaveBeenCalledOnce();
    expect(trava.ocupada()).toBe(true);
    pendente.terminar();
    await desfazendo;
    expect(trava.ocupada()).toBe(false);
  });

  it("uma gravação que lança, em vez de mostrar o erro, não some calada e solta a trava", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const tela = telaFalsa();
    const trava = criarUmaGravacaoPorVez(() => {});
    const gravacoes = { ...gravacoesQue(), apagar: vi.fn(async () => Promise.reject(new Error("sem rede"))) };
    await tocarNoDesfazer(aviso, trava, tela, gravacoes);
    expect(tela.mostrarErro).toHaveBeenLastCalledWith("Não deu para desfazer agora. Confira o cronograma.");
    expect(console.error).toHaveBeenCalledWith("Não deu para desfazer", "apagar", expect.any(Error));
    expect(trava.ocupada()).toBe(false);
    vi.restoreAllMocks();
  });

  it("a troca que volta pela metade mostra onde o ao ar livre ficou", async () => {
    const tela = telaFalsa();
    const troca: AvisoComDesfazer = { desfazer: "trocar", anterior: atividade("Trilha"), nova: atividade("Museu"), mensagem: "" };
    await tocarNoDesfazer(troca, criarUmaGravacaoPorVez(() => {}), tela, gravacoesQue({ voltarDaCerto: false }));
    expect(tela.mostrarErro).toHaveBeenLastCalledWith(expect.stringContaining("Trilha para o turno"));
  });
});
