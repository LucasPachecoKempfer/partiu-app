/**
 * A preparação do plano da conta antes de cada leitura (src/repositorio/migracao/antes-de-ler.ts):
 * quantas vezes a migração roda numa página, o aviso que sobra dela e o "Levar para a conta" do aviso.
 * O passo a passo da migração em si tem o próprio teste (levar-plano.test.ts); aqui ele é de mentira.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DependenciasDaMigracao, DesfechoDaMigracao } from "@/repositorio/migracao/levar-plano";

const falsos = vi.hoisted(() => ({
  levarPlanoDoNavegador: vi.fn(),
  perguntarSeLeva: vi.fn(),
  ativarViagem: vi.fn(),
}));

vi.mock("@/repositorio/migracao/levar-plano", () => ({ levarPlanoDoNavegador: falsos.levarPlanoDoNavegador }));
vi.mock("@/repositorio/migracao/pergunta-se-leva", () => ({ perguntarSeLeva: falsos.perguntarSeLeva }));
vi.mock("@/repositorio/migracao/pergunta-qual-plano", () => ({ perguntarQualPlano: vi.fn() }));
vi.mock("@/repositorio/local/repositorio-local", () => ({ criarRepositorioLocal: () => ({}) }));
vi.mock("@/repositorio/remoto/acoes-do-plano", () => ({ ACOES_DO_PLANO: { ativarViagem: falsos.ativarViagem } }));
vi.mock("@/servidor/acoes/migracao", () => ({ levarPlanoParaConta: vi.fn() }));

type ModuloAntesDeLer = typeof import("@/repositorio/migracao/antes-de-ler");

/** Uma migração que só termina quando o teste manda, para pegar leituras chegando no meio dela. */
function migracaoEmAndamento() {
  let terminar: (desfecho: DesfechoDaMigracao) => void = () => {};
  falsos.levarPlanoDoNavegador.mockReturnValueOnce(
    new Promise<DesfechoDaMigracao>((resolver) => {
      terminar = resolver;
    }),
  );
  return (desfecho: DesfechoDaMigracao) => terminar(desfecho);
}

/** O que a migração recebeu na última vez que rodou. */
function dependenciasDaUltimaMigracao(): DependenciasDaMigracao {
  return falsos.levarPlanoDoNavegador.mock.lastCall?.[0];
}

describe("preparar o plano da conta antes de ler", () => {
  // O estado é do módulo (uma página): cada teste começa com um módulo novo, como uma página nova.
  let antesDeLer: ModuloAntesDeLer;
  const recarregar = vi.fn();

  beforeEach(async () => {
    vi.resetModules();
    antesDeLer = await import("@/repositorio/migracao/antes-de-ler");
    vi.stubGlobal("window", { location: { reload: recarregar } });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("leituras ao mesmo tempo esperam a mesma migração", async () => {
    const terminar = migracaoEmAndamento();
    const leituras = [antesDeLer.prepararPlanoDaConta(), antesDeLer.prepararPlanoDaConta()];
    terminar("sem_plano_no_navegador");
    await Promise.all(leituras);
    expect(falsos.levarPlanoDoNavegador).toHaveBeenCalledTimes(1);
  });

  it("depois do primeiro desfecho, as leituras da mesma página não tentam de novo", async () => {
    falsos.levarPlanoDoNavegador.mockResolvedValue("ficou_no_navegador");
    await antesDeLer.prepararPlanoDaConta();
    await antesDeLer.prepararPlanoDaConta();
    expect(falsos.levarPlanoDoNavegador).toHaveBeenCalledTimes(1);
  });

  it("antes de a pessoa aceitar pelo aviso, a migração pergunta se leva", async () => {
    falsos.levarPlanoDoNavegador.mockResolvedValue("ficou_no_navegador");
    falsos.perguntarSeLeva.mockResolvedValue(false);
    await antesDeLer.prepararPlanoDaConta();
    await expect(dependenciasDaUltimaMigracao().perguntarSeLeva([])).resolves.toBe(false);
    expect(falsos.perguntarSeLeva).toHaveBeenCalledTimes(1);
  });

  it.each(["ficou_no_navegador", "falhou", "nao_deu_para_ler"] as const)("com o plano talvez ainda no navegador (%s), o aviso aparece", async (desfecho) => {
    falsos.levarPlanoDoNavegador.mockResolvedValue(desfecho);
    const ouvinte = vi.fn();
    antesDeLer.assinarSituacaoDoPlano(ouvinte);
    await antesDeLer.prepararPlanoDaConta();
    expect(antesDeLer.situacaoDoPlanoNoNavegador()).toBe(desfecho);
    expect(ouvinte).toHaveBeenCalled();
  });

  it.each(["levado", "sem_plano_no_navegador"] as const)("sem nada no navegador (%s), não há aviso", async (desfecho) => {
    falsos.levarPlanoDoNavegador.mockResolvedValue(desfecho);
    await antesDeLer.prepararPlanoDaConta();
    expect(antesDeLer.situacaoDoPlanoNoNavegador()).toBeNull();
  });

  it("um erro na migração não segura a leitura: vira o aviso de que não deu para levar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    falsos.levarPlanoDoNavegador.mockRejectedValue(new Error("IndexedDB fechado"));
    await expect(antesDeLer.prepararPlanoDaConta()).resolves.toBeUndefined();
    expect(antesDeLer.situacaoDoPlanoNoNavegador()).toBe("falhou");
    expect(console.error).toHaveBeenCalledWith("Erro ao preparar o plano da conta", expect.any(Error));
  });

  it("ativar a viagem escolhida na conta falha quando a ação recusa, para a migração saber", async () => {
    falsos.levarPlanoDoNavegador.mockResolvedValue("levado");
    await antesDeLer.prepararPlanoDaConta();
    const { ativarNaConta } = dependenciasDaUltimaMigracao();

    falsos.ativarViagem.mockResolvedValue({ ok: true, dados: undefined });
    await expect(ativarNaConta("id-da-viagem")).resolves.toBeUndefined();
    falsos.ativarViagem.mockResolvedValue({ ok: false, erro: "Não encontrado." });
    await expect(ativarNaConta("id-da-viagem")).rejects.toThrow("Não encontrado.");
    expect(falsos.ativarViagem).toHaveBeenCalledWith("id-da-viagem");
  });

  describe("levar pelo aviso", () => {
    it("tenta de novo mesmo depois do desfecho da página, sem perguntar outra vez", async () => {
      falsos.levarPlanoDoNavegador.mockResolvedValueOnce("ficou_no_navegador").mockResolvedValueOnce("levado");
      await antesDeLer.prepararPlanoDaConta();

      await antesDeLer.levarAgora();
      expect(falsos.levarPlanoDoNavegador).toHaveBeenCalledTimes(2);
      await expect(dependenciasDaUltimaMigracao().perguntarSeLeva([])).resolves.toBe(true);
      expect(falsos.perguntarSeLeva).not.toHaveBeenCalled();
    });

    it("quando levou, recarrega a página para as telas lerem o plano que subiu", async () => {
      falsos.levarPlanoDoNavegador.mockResolvedValue("levado");
      await antesDeLer.levarAgora();
      expect(recarregar).toHaveBeenCalledTimes(1);
      expect(antesDeLer.situacaoDoPlanoNoNavegador()).toBeNull();
    });

    it("quando falhou de novo, não recarrega e o aviso continua", async () => {
      falsos.levarPlanoDoNavegador.mockResolvedValue("falhou");
      await antesDeLer.levarAgora();
      expect(recarregar).not.toHaveBeenCalled();
      expect(antesDeLer.situacaoDoPlanoNoNavegador()).toBe("falhou");
    });
  });
});
