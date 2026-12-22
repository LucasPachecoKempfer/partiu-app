import { afterEach, describe, expect, it, vi } from "vitest";
import { gravarFerias, rascunhoInicial, temErros, validarFerias } from "@/app/ferias/dados-ferias";
import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import { SALVADOR } from "@/catalogo/destinos/salvador";
import { MENSAGEM_DO_PROBLEMA } from "@/dominio/periodo";
import { FUSO_PADRAO } from "@/dominio/tipos";
import { viagemEntrada } from "@/esquemas/viagem";
import type { Repositorio, Viagem } from "@/repositorio/tipos";

const VIAGEM_SALVA: Viagem = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  quem_vai: "familia",
  ritmo: 2,
  gostos: ["praia"],
  ativa: true,
  criado_em: "2026-12-10T12:00:00.000Z",
  atualizado_em: "2026-12-10T12:00:00.000Z",
};

describe("rascunho do formulário de férias", () => {
  it("a viagem salva vira um rascunho que o esquema aceita de volta", () => {
    const rascunho = rascunhoInicial(VIAGEM_SALVA);
    expect(rascunho).not.toHaveProperty("ativa");
    expect(viagemEntrada.safeParse(rascunho).success).toBe(true);
  });

  it("viagem nova começa em branco, no ritmo equilibrado e no fuso padrão", () => {
    const rascunho = rascunhoInicial(null);
    expect(rascunho).toMatchObject({
      destino_id: null,
      nome_destino: "",
      data_inicio: "",
      data_fim: "",
      ritmo: 2,
      fuso: FUSO_PADRAO,
      gostos: [],
    });
    expect(rascunhoInicial(null).id).not.toBe(rascunho.id);
  });
});

describe("validarFerias", () => {
  const preenchido = rascunhoInicial(VIAGEM_SALVA);

  it("sem erros quando está tudo preenchido", () => {
    expect(temErros(validarFerias(preenchido))).toBe(false);
  });

  it("destino só com espaços conta como vazio", () => {
    expect(validarFerias({ ...preenchido, nome_destino: "   " }).destino).toBe("Diga para onde vocês vão.");
  });

  it("mostra a mensagem do problema nas datas", () => {
    const semDatas = validarFerias({ ...preenchido, data_inicio: "", data_fim: "" });
    expect(semDatas.datas).toBe(MENSAGEM_DO_PROBLEMA.faltam);

    const voltaAntes = validarFerias({ ...preenchido, data_fim: "2026-12-01" });
    expect(voltaAntes.datas).toBe(MENSAGEM_DO_PROBLEMA.volta_antes_da_ida);
    expect(temErros(voltaAntes)).toBe(true);
  });
});

describe("gravar as férias com o rascunho", () => {
  const ferias = rascunhoInicial(VIAGEM_SALVA);
  const atividades = [
    atividadeDoPrograma(
      SALVADOR.programas[0],
      { data: "2026-12-19", turno: "manha", horario: null },
      { id: "5d2e8a41-7c3b-4f6a-9b1e-0a4c2d6e8f10", viagemId: ferias.id, ordem: 0, origem: "rascunho" },
    ),
  ];

  function repositorioQue(falha: { nasFerias?: boolean; noRascunho?: boolean } = {}) {
    return {
      salvarViagem: vi.fn<Repositorio["salvarViagem"]>(async () =>
        falha.nasFerias ? Promise.reject(new Error("sem rede")) : VIAGEM_SALVA,
      ),
      salvarAtividades: vi.fn<Repositorio["salvarAtividades"]>(async () =>
        falha.noRascunho ? Promise.reject(new Error("sem rede")) : [],
      ),
    };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const PRIMEIRA_VEZ = { feriasJaSalvas: false };

  it("grava as férias com os turnos ocupados e depois o rascunho", async () => {
    const repositorio = repositorioQue();
    const bloqueios = [{ id: "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", viagem_id: ferias.id, data: "2026-12-20", turno: "noite" as const, motivo: null }];
    expect(await gravarFerias(repositorio, ferias, bloqueios, atividades, PRIMEIRA_VEZ)).toBeNull();
    expect(repositorio.salvarViagem).toHaveBeenCalledWith(ferias, bloqueios);
    expect(repositorio.salvarAtividades).toHaveBeenCalledWith(atividades);
    const [ordemDasFerias] = repositorio.salvarViagem.mock.invocationCallOrder;
    const [ordemDoRascunho] = repositorio.salvarAtividades.mock.invocationCallOrder;
    expect(ordemDasFerias).toBeLessThan(ordemDoRascunho);
  });

  it("sem rascunho, grava só as férias", async () => {
    const repositorio = repositorioQue();
    expect(await gravarFerias(repositorio, ferias, [], [], PRIMEIRA_VEZ)).toBeNull();
    expect(repositorio.salvarAtividades).not.toHaveBeenCalled();
  });

  it("quando as férias falham, não tenta o rascunho", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const repositorio = repositorioQue({ nasFerias: true });
    expect(await gravarFerias(repositorio, ferias, [], atividades, PRIMEIRA_VEZ)).toBe("ferias");
    expect(repositorio.salvarAtividades).not.toHaveBeenCalled();
    expect(registro).toHaveBeenCalledWith("Não deu para salvar as férias", expect.any(Error));
  });

  it("quando só o rascunho falha, diz que as férias entraram", async () => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const repositorio = repositorioQue({ noRascunho: true });
    expect(await gravarFerias(repositorio, ferias, [], atividades, PRIMEIRA_VEZ)).toBe("rascunho");
    expect(registro).toHaveBeenCalledWith("As férias foram salvas, mas o rascunho não", expect.any(Error));
  });

  describe("tentando de novo depois de o rascunho falhar", () => {
    const DE_NOVO = { feriasJaSalvas: true };

    it("grava só o rascunho, sem gravar as férias outra vez", async () => {
      const repositorio = repositorioQue();
      expect(await gravarFerias(repositorio, ferias, [], atividades, DE_NOVO)).toBeNull();
      expect(repositorio.salvarViagem).not.toHaveBeenCalled();
      expect(repositorio.salvarAtividades).toHaveBeenCalledWith(atividades);
    });

    it("sem rede, a falha continua sendo do rascunho, e não das férias que já entraram", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const repositorio = repositorioQue({ nasFerias: true, noRascunho: true });
      expect(await gravarFerias(repositorio, ferias, [], atividades, DE_NOVO)).toBe("rascunho");
    });

    it("\"Prefiro montar do zero\" não grava nada: as férias já estão lá", async () => {
      const repositorio = repositorioQue({ nasFerias: true });
      expect(await gravarFerias(repositorio, ferias, [], [], DE_NOVO)).toBeNull();
      expect(repositorio.salvarViagem).not.toHaveBeenCalled();
      expect(repositorio.salvarAtividades).not.toHaveBeenCalled();
    });
  });
});
