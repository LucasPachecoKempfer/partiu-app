import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarConta, pedirNovaSenha, reenviarConfirmacao, sair } from "@/servidor/acoes/conta";
import { ERRO_INESPERADO_NA_CONTA } from "@/servidor/acoes/mensagens-de-conta";
import { LimiteExcedido } from "@/servidor/seguranca/limite";

// As ações de conta sem Supabase, Redis nem Next: cada peça de fora é de mentira.
const falsos = vi.hoisted(() => ({
  signUp: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signOut: vi.fn(),
  getClaims: vi.fn(),
  registrarAcesso: vi.fn(),
  exigirDentroDoLimite: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/servidor/supabase", () => ({
  clienteSupabase: async () => ({
    auth: {
      signUp: falsos.signUp,
      resend: falsos.resend,
      resetPasswordForEmail: falsos.resetPasswordForEmail,
      signOut: falsos.signOut,
      getClaims: falsos.getClaims,
    },
  }),
}));
vi.mock("@/servidor/seguranca/origem", () => ({ exigirMesmaOrigem: async () => {} }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: async () => {},
  registrarAcesso: falsos.registrarAcesso,
}));
vi.mock("@/servidor/seguranca/limite", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("@/servidor/seguranca/limite")>()),
  ipDoPedido: async () => "203.0.113.7",
  exigirDentroDoLimite: falsos.exigirDentroDoLimite,
}));
vi.mock("next/navigation", () => ({ redirect: falsos.redirect }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }) }));

const EMAIL = "bia@exemplo.com";

/** A recusa que o Supabase só dá para um e-mail que tem conta. */
const MANDOU_HA_POUCO = { error: { code: "over_email_send_rate_limit" } };
const MANDOU = { data: {}, error: null };

function formulario(campos: Record<string, string>): FormData {
  const dados = new FormData();
  for (const [nome, valor] of Object.entries(campos)) dados.set(nome, valor);
  return dados;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("pedidos de e-mail não revelam quem tem conta", () => {
  const pedidos = [
    {
      nome: "esqueci minha senha",
      falso: falsos.resetPasswordForEmail,
      pedir: () => pedirNovaSenha({}, formulario({ email: EMAIL })),
    },
    {
      nome: "reenviar a confirmação",
      falso: falsos.resend,
      pedir: () => reenviarConfirmacao({}, formulario({ email: EMAIL })),
    },
    {
      nome: "criar conta",
      falso: falsos.signUp,
      pedir: () => criarConta({}, formulario({ nome: "Bia", email: EMAIL, senha: "praia2026sol" })),
    },
  ];

  for (const { nome, falso, pedir } of pedidos) {
    it(`${nome}: "mandado há pouco" (só para quem tem conta) responde igual a um envio`, async () => {
      falso.mockResolvedValue(MANDOU);
      const enviado = await pedir();
      falso.mockResolvedValue(MANDOU_HA_POUCO);
      const recusado = await pedir();

      expect(recusado).toEqual(enviado);
      expect(recusado).toEqual({ enviadoPara: EMAIL });
    });

    it(`${nome}: outro erro do Supabase continua aparecendo`, async () => {
      falso.mockResolvedValue({ error: { code: "algo_novo" } });
      expect((await pedir()).erro).toBe(ERRO_INESPERADO_NA_CONTA);
    });
  }

  it("só registra o pedido de nova senha quando o e-mail foi mesmo mandado", async () => {
    falsos.resetPasswordForEmail.mockResolvedValue(MANDOU_HA_POUCO);
    await pedirNovaSenha({}, formulario({ email: EMAIL }));
    expect(falsos.registrarAcesso).not.toHaveBeenCalled();

    falsos.resetPasswordForEmail.mockResolvedValue(MANDOU);
    await pedirNovaSenha({}, formulario({ email: EMAIL }));
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "recuperacao");
  });
});

describe("sair", () => {
  beforeEach(() => {
    falsos.signOut.mockResolvedValue({ error: null });
  });

  function comSessao(usuarioId: string | null) {
    falsos.getClaims.mockResolvedValue({ data: usuarioId ? { claims: { sub: usuarioId } } : null, error: null });
  }

  it("com sessão e dentro do limite, registra a saída, sai e volta para Entrar", async () => {
    comSessao("id-da-bia");
    await sair();
    expect(falsos.exigirDentroDoLimite).toHaveBeenCalledWith("gravacao", "id-da-bia");
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "saida");
    expect(falsos.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(falsos.redirect).toHaveBeenCalledWith("/entrar");
  });

  it("sem sessão, não grava nada no registro: um script em loop não enche a tabela", async () => {
    comSessao(null);
    await sair();
    expect(falsos.registrarAcesso).not.toHaveBeenCalled();
    expect(falsos.exigirDentroDoLimite).not.toHaveBeenCalled();
    expect(falsos.redirect).toHaveBeenCalledWith("/entrar");
  });

  it("com o limite estourado ou o Redis fora do ar, sai do mesmo jeito, só sem a linha no registro", async () => {
    comSessao("id-da-bia");
    for (const falha of [new LimiteExcedido(false), new TypeError("fetch failed")]) {
      falsos.exigirDentroDoLimite.mockRejectedValueOnce(falha);
      await sair();
    }
    expect(falsos.registrarAcesso).not.toHaveBeenCalled();
    expect(falsos.signOut).toHaveBeenCalledTimes(2);
    expect(falsos.redirect).toHaveBeenCalledTimes(2);
  });
});
