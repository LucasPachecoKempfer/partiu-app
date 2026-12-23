import { describe, expect, it, vi } from "vitest";
import { comoFicaAoMarcar, criarMarcarNaHora, type TelaDoMarcar } from "@/ganchos/marcar-feita";
import type { Atividade } from "@/repositorio/tipos";

// O círculo de feita muda na hora, antes de a gravação voltar: a tela mostra comoFicaAoMarcar, e
// criarMarcarNaHora cuida da gravação, da volta atrás e do segundo toque.

const FUSO = "America/Sao_Paulo";
const AGORA = new Date("2026-12-23T13:00:00Z"); // 23/12, 10h em São Paulo

function atividade(campos: Partial<Atividade> = {}): Atividade {
  return {
    id: "museu",
    viagem_id: "viagem",
    titulo: "Museu do Amanhã",
    data: "2026-12-23",
    turno: "manha",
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

describe("como a atividade fica com o toque no círculo", () => {
  it("marcada, vira feita, com a hora do toque", () => {
    expect(comoFicaAoMarcar(atividade(), true, AGORA, FUSO)).toMatchObject({
      estado: "feita",
      feita_em: AGORA.toISOString(),
    });
  });

  it("desmarcada hoje, volta a planejada", () => {
    const feita = atividade({ estado: "feita", feita_em: AGORA.toISOString() });
    expect(comoFicaAoMarcar(feita, false, AGORA, FUSO)).toMatchObject({ estado: "planejada", feita_em: null });
  });

  it("desmarcada num dia que já acabou, vai direto para Ficou para trás", () => {
    const ontem = atividade({ data: "2026-12-21", estado: "feita", feita_em: "2026-12-21T15:00:00Z" });
    expect(comoFicaAoMarcar(ontem, false, AGORA, FUSO)).toMatchObject({ estado: "ficou_para_tras", feita_em: null });
  });

  it("não mexe no resto da atividade", () => {
    const marcada = comoFicaAoMarcar(atividade({ titulo: "Praia" }), true, AGORA, FUSO);
    expect(marcada).toMatchObject({ id: "museu", titulo: "Praia", data: "2026-12-23", turno: "manha" });
  });

  it("uma do Se der tempo, desmarcada, volta a planejada", () => {
    const semData = atividade({ data: null, turno: null, estado: "feita", feita_em: AGORA.toISOString() });
    expect(comoFicaAoMarcar(semData, false, AGORA, FUSO)).toMatchObject({ estado: "planejada" });
  });

  it("o dia só acaba às 4h do dia seguinte, no fuso da viagem", () => {
    const feitaHoje = atividade({ estado: "feita", feita_em: AGORA.toISOString() });
    const as3e59 = new Date("2026-12-24T06:59:00Z"); // 24/12, 3h59 em São Paulo
    const as4h = new Date("2026-12-24T07:00:00Z");
    expect(comoFicaAoMarcar(feitaHoje, false, as3e59, FUSO).estado).toBe("planejada");
    expect(comoFicaAoMarcar(feitaHoje, false, as4h, FUSO).estado).toBe("ficou_para_tras");
  });

  it("sem o fuso da viagem, desmarcada fica planejada", () => {
    const ontem = atividade({ data: "2026-12-21", estado: "feita", feita_em: "2026-12-21T15:00:00Z" });
    expect(comoFicaAoMarcar(ontem, false, AGORA, null).estado).toBe("planejada");
  });
});

/** Uma tela de mentira: a gravação só volta quando o teste manda. */
function telaQueEspera() {
  let voltar: (salva: Atividade | null) => void = () => {};
  const tela = {
    salvar: vi.fn<TelaDoMarcar["salvar"]>(
      () =>
        new Promise((resolver) => {
          voltar = resolver;
        }),
    ),
    mostrarNaTela: vi.fn<TelaDoMarcar["mostrarNaTela"]>(),
  };
  return { tela, voltar: (salva: Atividade | null) => voltar(salva) };
}

describe("marcar feita na hora", () => {
  const museu = atividade();
  const museuFeito = comoFicaAoMarcar(museu, true, AGORA, FUSO);

  it("mostra a atividade como ficou antes de a gravação voltar", async () => {
    const marcarNaHora = criarMarcarNaHora();
    const { tela, voltar } = telaQueEspera();

    const marcando = marcarNaHora(museu, museuFeito, tela);
    expect(tela.mostrarNaTela).toHaveBeenCalledWith(expect.any(Function), museuFeito);
    expect(tela.salvar).toHaveBeenCalledWith(museuFeito);

    voltar(museuFeito);
    expect(await marcando).toBe(museuFeito);
    // Deu certo: a tela não volta atrás.
    expect(tela.mostrarNaTela).toHaveBeenCalledTimes(1);
  });

  it("um segundo toque na mesma atividade, antes de a gravação voltar, não faz nada", async () => {
    const marcarNaHora = criarMarcarNaHora();
    const { tela, voltar } = telaQueEspera();

    const primeiro = marcarNaHora(museu, museuFeito, tela);
    expect(await marcarNaHora(museuFeito, museu, tela)).toBeNull();
    expect(tela.salvar).toHaveBeenCalledTimes(1);

    voltar(museuFeito);
    await primeiro;
    // Depois que a gravação voltou, o toque seguinte grava.
    void marcarNaHora(museuFeito, museu, tela);
    expect(tela.salvar).toHaveBeenCalledTimes(2);
  });

  it("um toque em outra atividade grava normalmente", () => {
    const marcarNaHora = criarMarcarNaHora();
    const { tela } = telaQueEspera();
    const praia = atividade({ id: "praia" });

    void marcarNaHora(museu, museuFeito, tela);
    void marcarNaHora(praia, comoFicaAoMarcar(praia, true, AGORA, FUSO), tela);
    expect(tela.salvar).toHaveBeenCalledTimes(2);
  });

  it("se a gravação falhar, volta como estava, mas só se nada mais mudou na atividade", async () => {
    const marcarNaHora = criarMarcarNaHora();
    const { tela, voltar } = telaQueEspera();

    const marcando = marcarNaHora(museu, museuFeito, tela);
    voltar(null);
    expect(await marcando).toBeNull();

    expect(tela.mostrarNaTela).toHaveBeenCalledTimes(2);
    const [quemVolta, comoVolta] = tela.mostrarNaTela.mock.calls[1];
    expect(comoVolta).toBe(museu);
    expect(quemVolta(museuFeito)).toBe(true);
    // Uma cópia igual, mas outra (renomeada ou trocada no meio), já é uma mudança mais nova.
    expect(quemVolta({ ...museuFeito })).toBe(false);
  });

  it("solta a atividade mesmo se a gravação der erro", async () => {
    const marcarNaHora = criarMarcarNaHora();
    const tela: TelaDoMarcar = { salvar: () => Promise.reject(new Error("sem rede")), mostrarNaTela: () => {} };

    await expect(marcarNaHora(museu, museuFeito, tela)).rejects.toThrow("sem rede");
    const salvar = vi.fn<TelaDoMarcar["salvar"]>(async () => museuFeito);
    await marcarNaHora(museu, museuFeito, { ...tela, salvar });
    expect(salvar).toHaveBeenCalledTimes(1);
  });
});
