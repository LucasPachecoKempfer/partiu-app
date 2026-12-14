import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/(conta)/entrar/google/route";
import { LimiteExcedido } from "@/servidor/seguranca/limite";

// A ida para o Google sem Supabase nem Redis: o limite e o endereço do Google são de mentira.
const falsos = vi.hoisted(() => ({
  exigirDentroDoLimite: vi.fn(),
  signInWithOAuth: vi.fn(),
}));

vi.mock("@/servidor/ambiente", () => ({
  contasConfiguradas: () => true,
  ambiente: () => ({ SITE_URL: "http://localhost:3000" }),
}));
vi.mock("@/servidor/supabase", () => ({
  clienteSupabase: async () => ({ auth: { signInWithOAuth: falsos.signInWithOAuth } }),
}));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: falsos.exigirDentroDoLimite,
}));
vi.mock("@/servidor/seguranca/limite", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/servidor/seguranca/limite")>()),
  ipDoPedido: async () => "203.0.113.7",
}));

const ENDERECO_DO_GOOGLE = "http://127.0.0.1:54321/auth/v1/authorize?provider=google";

describe("ir para o Google", () => {
  beforeEach(() => {
    falsos.exigirDentroDoLimite.mockResolvedValue(undefined);
    falsos.signInWithOAuth.mockResolvedValue({ data: { url: ENDERECO_DO_GOOGLE }, error: null });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("dentro do limite, leva para a tela do Google", async () => {
    const resposta = await GET();
    expect(resposta.headers.get("location")).toBe(ENDERECO_DO_GOOGLE);
  });

  it("com o limite estourado, volta para Entrar com o aviso de muitas tentativas", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new LimiteExcedido(true));
    const resposta = await GET();
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/entrar?erro=muitas-tentativas");
  });

  it("com o Redis fora do ar, volta para Entrar com o aviso, e não numa página 500", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new TypeError("fetch failed"));
    const resposta = await GET();
    expect(resposta.status).toBe(307);
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/entrar?erro=google");
    // Registra só o tipo do erro, sem a mensagem.
    expect(console.error).toHaveBeenCalledWith("Entrar com Google: erro inesperado na ida.", "TypeError");
  });
});
