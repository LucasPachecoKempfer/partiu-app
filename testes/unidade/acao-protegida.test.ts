import { AuthRetryableFetchError, type PostgrestError } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { acaoProtegida } from "@/servidor/acoes/protegida";
import { ErroNoBanco } from "@/servidor/plano/erro-no-banco";
import { OrigemRecusada } from "@/servidor/seguranca/descrever-erro";
import { LimiteExcedido } from "@/servidor/seguranca/limite";

// O molde das ações do plano sem Supabase, Redis nem Next: a sessão é de mentira.
const falsos = vi.hoisted(() => ({ getClaims: vi.fn(), exigirMesmaOrigem: vi.fn(), exigirDentroDoLimite: vi.fn() }));

vi.mock("@/servidor/supabase", () => ({ clienteSupabase: async () => ({ auth: { getClaims: falsos.getClaims } }) }));
vi.mock("@/servidor/seguranca/origem", () => ({ exigirMesmaOrigem: falsos.exigirMesmaOrigem }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: falsos.exigirDentroDoLimite,
}));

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

describe("o que as ações do plano devolvem e registram quando algo dá errado", () => {
  const salvarTitulo = acaoProtegida(z.object({ titulo: z.string().max(5) }).strict(), "gravacao", async () => {
    const regra = { message: "A data precisa estar dentro da viagem.", code: "P0001", details: "", hint: "" };
    throw new ErroNoBanco(regra as PostgrestError);
  });

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    falsos.getClaims.mockResolvedValue({ data: { claims: { sub: "id-da-bia" } }, error: null });
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("com o limite estourado, diz o motivo, para a tela pedir para esperar", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new LimiteExcedido(false));
    await expect(lerAlgo()).resolves.toEqual({
      ok: false,
      erro: "Muitas tentativas. Espere um pouco e tente de novo.",
      motivo: "limite",
    });
  });

  it("a validação recusada vai para o log com o campo e o problema, sem o valor", async () => {
    const resultado = await salvarTitulo({ titulo: "Museu do Amanhã", dono_id: "id-da-ana" });
    expect(resultado).toEqual({ ok: false, erro: "Dados inválidos." });
    const registro = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(registro).toContain("titulo too_big");
    expect(registro).toContain("unrecognized_keys");
    expect(registro).not.toContain("Museu");
    expect(registro).not.toContain("id-da-ana");
  });

  it("a origem recusada vai para o log, para achar um SITE_URL errado", async () => {
    falsos.exigirMesmaOrigem.mockRejectedValue(new OrigemRecusada("https://www.partiu.app"));
    await lerAlgo();
    expect(console.error).toHaveBeenCalledWith("Erro em ação de servidor", "OrigemRecusada: origem https://www.partiu.app");
  });

  it("a regra do banco que barrou vai para o log, e a pessoa lê só a mensagem curta", async () => {
    const resultado = await salvarTitulo({ titulo: "Praia" });
    expect(resultado).toEqual({ ok: false, erro: "Não deu para salvar agora. Tente de novo." });
    expect(console.error).toHaveBeenCalledWith(
      "Erro em ação de servidor",
      "ErroNoBanco: P0001 A data precisa estar dentro da viagem.",
    );
  });
});
