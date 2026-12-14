import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apagarConta, entrarDeNovo } from "@/servidor/acoes/minha-conta";

// Perfil e conta sem Supabase, Redis nem Next: a sessão e o banco são de mentira.
const falsos = vi.hoisted(() => ({
  getClaims: vi.fn(),
  rpc: vi.fn(),
  signOut: vi.fn(),
  registrarAcesso: vi.fn(),
  lembrarDeVoltarParaAConta: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/servidor/supabase", () => ({
  clienteSupabase: async () => ({
    auth: { getClaims: falsos.getClaims, signOut: falsos.signOut },
    rpc: falsos.rpc,
  }),
}));
vi.mock("@/servidor/seguranca/origem", () => ({ exigirMesmaOrigem: async () => {} }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: async () => {},
  registrarAcesso: falsos.registrarAcesso,
}));
vi.mock("@/servidor/volta-para-a-conta", () => ({ lembrarDeVoltarParaAConta: falsos.lembrarDeVoltarParaAConta }));
vi.mock("next/navigation", () => ({ redirect: falsos.redirect }));

const EMAIL = "bia@exemplo.com";

/** A sessão da Bia, que entrou há `minutos` minutos. */
function sessao({ minutos, email = EMAIL }: { minutos: number; email?: string | null }) {
  const entrada = Math.floor(Date.now() / 1000) - minutos * 60;
  const claims = { sub: "id-da-bia", email, amr: [{ method: "password", timestamp: entrada }] };
  falsos.getClaims.mockResolvedValue({ data: { claims }, error: null });
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  falsos.rpc.mockResolvedValue({ error: null });
  falsos.signOut.mockResolvedValue({ error: null });
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("apagar a conta", () => {
  it("com o e-mail certo e uma entrada recente, registra, apaga e sai neste navegador", async () => {
    sessao({ minutos: 2 });
    await expect(apagarConta({ email: "Bia@Exemplo.com " })).resolves.toEqual({ ok: true, dados: "apagada" });
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "conta_apagada");
    expect(falsos.rpc).toHaveBeenCalledWith("apagar_minha_conta");
    expect(falsos.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("com outro e-mail, não apaga", async () => {
    sessao({ minutos: 2 });
    await expect(apagarConta({ email: "ana@exemplo.com" })).resolves.toEqual({ ok: true, dados: "email_nao_confere" });
    expect(falsos.rpc).not.toHaveBeenCalled();
  });

  it("com uma entrada antiga, pede para entrar de novo, sem apagar nem registrar", async () => {
    sessao({ minutos: 30 });
    await expect(apagarConta({ email: EMAIL })).resolves.toEqual({ ok: true, dados: "entrar_de_novo" });
    expect(falsos.rpc).not.toHaveBeenCalled();
    expect(falsos.registrarAcesso).not.toHaveBeenCalled();
  });

  it("uma sessão sem e-mail é um erro, e não \"esse não é o e-mail\"", async () => {
    sessao({ minutos: 2, email: null });
    const resultado = await apagarConta({ email: EMAIL });
    expect(resultado).toEqual({ ok: false, erro: "Não deu para salvar agora. Tente de novo." });
    expect(console.error).toHaveBeenCalledWith("Erro em ação de servidor", "SessaoSemEmail");
    expect(falsos.rpc).not.toHaveBeenCalled();
  });

  it("se o banco falhar, a sessão continua e o log diz o código", async () => {
    sessao({ minutos: 2 });
    falsos.rpc.mockResolvedValue({ error: { message: "falhou", code: "57014", details: "", hint: "" } });
    const resultado = await apagarConta({ email: EMAIL });
    expect(resultado.ok).toBe(false);
    expect(falsos.signOut).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith("Erro em ação de servidor", "ErroNoBanco: 57014 falhou");
  });

  it("não aceita dizer de quem é a conta", async () => {
    sessao({ minutos: 2 });
    const resultado = await apagarConta({ email: EMAIL, usuario_id: "id-da-ana" });
    expect(resultado).toEqual({ ok: false, erro: "Dados inválidos." });
    expect(falsos.rpc).not.toHaveBeenCalled();
  });
});

describe("entrar de novo para apagar a conta", () => {
  it("sai neste navegador, lembra de voltar para Perfil e conta e vai para Entrar com o aviso", async () => {
    await entrarDeNovo();
    expect(falsos.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(falsos.lembrarDeVoltarParaAConta).toHaveBeenCalled();
    expect(falsos.redirect).toHaveBeenCalledWith("/entrar?aviso=entre-de-novo");
  });
});
