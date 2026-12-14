import { describe, expect, it, vi } from "vitest";
import { comPlanoGuardado, VALIDADE_DO_PLANO_EM_MS } from "@/repositorio/remoto/plano-guardado";
import type { PlanoAtivo, Repositorio, Viagem } from "@/repositorio/tipos";

const RIO = { id: "viagem-rio", nome_destino: "Rio de Janeiro" } as Viagem;
const PLANO: PlanoAtivo = {
  viagem: RIO,
  atividades: [],
  bloqueados: [{ id: "ceia", viagem_id: RIO.id, data: "2026-12-24", turno: "noite" }],
};

/** Um repositório com conta de mentira, que conta as idas ao servidor, e um relógio que o teste adianta. */
function montar() {
  let agora = 0;
  const servidor = {
    planoAtivo: vi.fn(async () => structuredClone(PLANO)),
    viagemAtivaComBloqueados: vi.fn(async () => ({ viagem: RIO, bloqueados: [] })),
    salvarAtividade: vi.fn(async () => ({})),
  };
  const repositorio = comPlanoGuardado(servidor as unknown as Repositorio, () => agora);
  return { repositorio, servidor, adiantar: (milissegundos: number) => (agora += milissegundos) };
}

describe("o plano guardado no navegador, com conta", () => {
  it("trocar de aba dentro do prazo não vai ao servidor", async () => {
    const { repositorio, servidor, adiantar } = montar();
    await repositorio.planoAtivo();
    adiantar(VALIDADE_DO_PLANO_EM_MS - 1);
    expect(await repositorio.planoAtivo()).toEqual(PLANO);
    expect(servidor.planoAtivo).toHaveBeenCalledTimes(1);
  });

  it("depois do prazo, lê de novo: a mudança feita em outro aparelho aparece", async () => {
    const { repositorio, servidor, adiantar } = montar();
    await repositorio.planoAtivo();
    adiantar(VALIDADE_DO_PLANO_EM_MS);
    await repositorio.planoAtivo();
    expect(servidor.planoAtivo).toHaveBeenCalledTimes(2);
  });

  it("duas telas lendo ao mesmo tempo esperam a mesma leitura", async () => {
    const { repositorio, servidor } = montar();
    await Promise.all([repositorio.planoAtivo(), repositorio.planoAtivo()]);
    expect(servidor.planoAtivo).toHaveBeenCalledTimes(1);
  });

  it("qualquer gravação esquece o plano, até a que não está na lista de leituras", async () => {
    const { repositorio, servidor } = montar();
    await repositorio.planoAtivo();
    await repositorio.salvarAtividade({} as never);
    await repositorio.planoAtivo();
    expect(servidor.planoAtivo).toHaveBeenCalledTimes(2);
  });

  it("uma leitura que termina durante uma gravação não fica guardada", async () => {
    const { repositorio, servidor } = montar();
    let terminarGravacao = () => {};
    servidor.salvarAtividade.mockImplementationOnce(() => new Promise((resolver) => (terminarGravacao = () => resolver({}))));
    const gravacao = repositorio.salvarAtividade({} as never);
    await repositorio.planoAtivo();
    terminarGravacao();
    await gravacao;
    await repositorio.planoAtivo();
    expect(servidor.planoAtivo).toHaveBeenCalledTimes(2);
  });

  it("uma leitura que falhou não fica guardada", async () => {
    const { repositorio, servidor } = montar();
    servidor.planoAtivo.mockRejectedValueOnce(new Error("sem internet"));
    await expect(repositorio.planoAtivo()).rejects.toThrow("sem internet");
    expect(await repositorio.planoAtivo()).toEqual(PLANO);
  });

  it("cada tela recebe uma cópia: o que uma muda não aparece na outra", async () => {
    const { repositorio } = montar();
    const primeira = await repositorio.planoAtivo();
    primeira?.bloqueados.pop();
    expect((await repositorio.planoAtivo())?.bloqueados).toHaveLength(1);
  });

  it("a tela Férias usa o plano guardado, e sem ele lê só a viagem e os turnos", async () => {
    const { repositorio, servidor, adiantar } = montar();
    expect(await repositorio.viagemAtivaComBloqueados()).toEqual({ viagem: RIO, bloqueados: [] });
    expect(servidor.planoAtivo).not.toHaveBeenCalled();

    await repositorio.planoAtivo();
    expect(await repositorio.viagemAtivaComBloqueados()).toEqual({ viagem: RIO, bloqueados: PLANO.bloqueados });
    expect(servidor.viagemAtivaComBloqueados).toHaveBeenCalledTimes(1);

    adiantar(VALIDADE_DO_PLANO_EM_MS);
    await repositorio.viagemAtivaComBloqueados();
    expect(servidor.viagemAtivaComBloqueados).toHaveBeenCalledTimes(2);
  });
});
