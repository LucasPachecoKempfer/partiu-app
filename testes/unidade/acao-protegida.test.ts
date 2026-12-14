import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { acaoProtegida } from "@/servidor/acoes/protegida";

// O molde das ações do plano sem Supabase, Redis nem Next: a sessão é de mentira.
const falsos = vi.hoisted(() => ({ getClaims: vi.fn() }));

vi.mock("@/servidor/supabase", () => ({ clienteSupabase: async () => ({ auth: { getClaims: falsos.getClaims } }) }));
vi.mock("@/servidor/seguranca/origem", () => ({ exigirMesmaOrigem: async () => {} }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({ exigirDentroDoLimiteComRegistro: async () => {} }));

const lerAlgo = acaoProtegida(z.undefined(), "leitura", async (_entrada, { usuarioId }) => `plano de ${usuarioId}`);

describe("a sessão nas ações do plano", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("com sessão, a ação roda com o dono da sessão", async () => {
    falsos.getClaims.mockResolvedValue({ data: { claims: { sub: "id-da-bia" } }, error: null });
    await expect(lerAlgo()).resolves.toEqual({ ok: true, dados: "plano de id-da-bia" });
  });

  it("sem sessão, ou com uma que acabou, diz que é a sessão: a tela leva para Entrar", async () => {
    const semSessao = { ok: false, erro: "Sua sessão terminou. Entre de novo.", motivo: "sem_sessao" };
    falsos.getClaims.mockResolvedValue({ data: null, error: null });
    await expect(lerAlgo()).resolves.toEqual(semSessao);
    falsos.getClaims.mockResolvedValue({ data: null, error: { name: "AuthApiError", message: "Invalid Refresh Token" } });
    await expect(lerAlgo()).resolves.toEqual(semSessao);
  });

  it("com o Supabase Auth fora do ar, pede para tentar de novo, e não para entrar de novo", async () => {
    falsos.getClaims.mockResolvedValue({ data: null, error: new AuthRetryableFetchError("fetch failed", 0) });
    const resultado = await lerAlgo();
    expect(resultado).toEqual({ ok: false, erro: "Não deu para salvar agora. Tente de novo." });
    expect(console.error).toHaveBeenCalledWith("Erro em ação de servidor", "AuthRetryableFetchError");
  });
});
