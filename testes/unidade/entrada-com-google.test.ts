import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/(conta)/entrar/google/route";
import { GET as voltarDoGoogle } from "@/app/(conta)/entrar/google/volta/route";
import { LimiteExcedido } from "@/servidor/seguranca/limite";

// A ida e a volta do Google sem Supabase nem Redis: o limite, o registro e o Supabase são de mentira.
const falsos = vi.hoisted(() => ({
  exigirDentroDoLimite: vi.fn(),
  registrarAcesso: vi.fn(),
  signInWithOAuth: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  esquecerUsoSemConta: vi.fn(),
  destinoDepoisDeEntrar: vi.fn(),
}));

vi.mock("@/servidor/ambiente", () => ({
  contasConfiguradas: () => true,
  ambiente: () => ({ SITE_URL: "http://localhost:3000" }),
}));
vi.mock("@/servidor/supabase", () => ({
  clienteSupabase: async () => ({
    auth: { signInWithOAuth: falsos.signInWithOAuth, exchangeCodeForSession: falsos.exchangeCodeForSession },
  }),
}));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: falsos.exigirDentroDoLimite,
  registrarAcesso: falsos.registrarAcesso,
}));
vi.mock("@/servidor/escolha-sem-conta", () => ({ esquecerUsoSemConta: falsos.esquecerUsoSemConta }));
vi.mock("@/servidor/volta-para-a-conta", () => ({ destinoDepoisDeEntrar: falsos.destinoDepoisDeEntrar }));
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

describe("voltar do Google", () => {
  const ENTRAR_COM_AVISO = "http://localhost:3000/entrar?erro=google";

  function volta(parametros: string) {
    return voltarDoGoogle(new NextRequest(`http://localhost:3000/entrar/google/volta?${parametros}`));
  }

  beforeEach(() => {
    falsos.exigirDentroDoLimite.mockResolvedValue(undefined);
    falsos.exchangeCodeForSession.mockResolvedValue({ error: null });
    falsos.destinoDepoisDeEntrar.mockResolvedValue("/");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
  });

  it("com o código certo, entra, registra a entrada, esquece o \"Usar sem conta\" e abre o Início", async () => {
    const resposta = await volta("code=codigo-do-google");
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/");
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "login_ok");
    expect(falsos.esquecerUsoSemConta).toHaveBeenCalled();
  });

  it("quem saiu para entrar de novo antes de apagar a conta volta para Perfil e conta", async () => {
    falsos.destinoDepoisDeEntrar.mockResolvedValue("/conta");
    const resposta = await volta("code=codigo-do-google");
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/conta");
  });

  it("quando o Supabase volta com erro, registra os códigos limpos no log e volta para Entrar", async () => {
    const resposta = await volta("error=server_error&error_code=unexpected_failure%3Cscript%3E&error_description=Database+error");
    expect(resposta.headers.get("location")).toBe(ENTRAR_COM_AVISO);
    expect(console.error).toHaveBeenCalledWith(
      "Entrar com Google: o Supabase voltou com erro.",
      "server_error",
      "unexpected_failurescript",
    );
    expect(falsos.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("conta no limite de pedidos por IP antes de trocar o código", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new LimiteExcedido(true));
    const resposta = await volta("code=codigo-do-google");
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/entrar?erro=muitas-tentativas");
    expect(falsos.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("um link solto, sem o verificador deste navegador, volta para Entrar sem gravar no registro", async () => {
    falsos.exchangeCodeForSession.mockResolvedValue({ error: { code: "pkce_code_verifier_not_found" } });
    const resposta = await volta("code=aaaaaaaaaa");
    expect(resposta.headers.get("location")).toBe(ENTRAR_COM_AVISO);
    expect(falsos.registrarAcesso).not.toHaveBeenCalled();
  });

  it("uma troca recusada pelo Supabase vai para o registro como falha", async () => {
    falsos.exchangeCodeForSession.mockResolvedValue({ error: { code: "flow_state_expired" } });
    const resposta = await volta("code=codigo-do-google");
    expect(resposta.headers.get("location")).toBe(ENTRAR_COM_AVISO);
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "login_falhou");
  });

  it("com o Redis ou o Supabase fora do ar, volta para Entrar com o aviso, e não numa página 500", async () => {
    falsos.exchangeCodeForSession.mockRejectedValue(new TypeError("fetch failed"));
    const resposta = await volta("code=codigo-do-google");
    expect(resposta.headers.get("location")).toBe(ENTRAR_COM_AVISO);
    expect(console.error).toHaveBeenCalledWith("Entrar com Google: erro inesperado na volta.", "TypeError");
  });

  it("quem desiste na tela do Google volta para Entrar sem aviso, e um código malformado nem é tentado", async () => {
    expect((await volta("error=access_denied")).headers.get("location")).toBe("http://localhost:3000/entrar");
    expect((await volta("code=curto")).headers.get("location")).toBe(ENTRAR_COM_AVISO);
    expect(falsos.exigirDentroDoLimite).not.toHaveBeenCalled();
  });
});
