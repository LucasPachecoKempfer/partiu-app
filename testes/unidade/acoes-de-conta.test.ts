import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  confirmarLink,
  criarConta,
  entrar,
  pedirNovaSenha,
  reenviarConfirmacao,
  sair,
  salvarNovaSenha,
} from "@/servidor/acoes/conta";
import { ERRO_INESPERADO_NA_CONTA } from "@/servidor/acoes/mensagens-de-conta";
import { LimiteExcedido } from "@/servidor/seguranca/limite";

// As ações de conta sem Supabase, Redis nem Next: cada peça de fora é de mentira.
const falsos = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  verifyOtp: vi.fn(),
  esquecerUsoSemConta: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signOut: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  registrarAcesso: vi.fn(),
  exigirDentroDoLimite: vi.fn(),
  redirect: vi.fn(),
  destinoDepoisDeEntrar: vi.fn(),
}));

vi.mock("@/servidor/supabase", () => ({
  clienteSupabase: async () => ({
    auth: {
      signUp: falsos.signUp,
      signInWithPassword: falsos.signInWithPassword,
      verifyOtp: falsos.verifyOtp,
      resend: falsos.resend,
      resetPasswordForEmail: falsos.resetPasswordForEmail,
      signOut: falsos.signOut,
      getClaims: falsos.getClaims,
      updateUser: falsos.updateUser,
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
vi.mock("@/servidor/escolha-sem-conta", () => ({
  esquecerUsoSemConta: falsos.esquecerUsoSemConta,
  lembrarUsoSemConta: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }) }));
vi.mock("@/servidor/volta-para-a-conta", () => ({ destinoDepoisDeEntrar: falsos.destinoDepoisDeEntrar }));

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
  falsos.destinoDepoisDeEntrar.mockResolvedValue("/");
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

describe("entrar na conta esquece o \"Usar sem conta\" deste navegador", () => {
  it("ao entrar com e-mail e senha", async () => {
    falsos.signInWithPassword.mockResolvedValue({ error: null });
    await entrar({}, formulario({ email: EMAIL, senha: "praia2026sol" }));
    expect(falsos.esquecerUsoSemConta).toHaveBeenCalled();
    expect(falsos.redirect).toHaveBeenCalledWith("/");
  });

  it("ao entrar pelo link do e-mail", async () => {
    falsos.verifyOtp.mockResolvedValue({ error: null });
    await confirmarLink({}, formulario({ token_hash: "token-de-exemplo-do-link", tipo: "cadastro" }));
    expect(falsos.esquecerUsoSemConta).toHaveBeenCalled();
  });

  it("com a senha errada, não mexe em nada", async () => {
    falsos.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    await entrar({}, formulario({ email: EMAIL, senha: "praia2026sol" }));
    expect(falsos.esquecerUsoSemConta).not.toHaveBeenCalled();
  });
});

describe("quem saiu para entrar de novo antes de apagar a conta volta para Perfil e conta", () => {
  beforeEach(() => {
    falsos.destinoDepoisDeEntrar.mockResolvedValue("/conta");
  });

  it("ao entrar com e-mail e senha", async () => {
    falsos.signInWithPassword.mockResolvedValue({ error: null });
    await entrar({}, formulario({ email: EMAIL, senha: "praia2026sol" }));
    expect(falsos.redirect).toHaveBeenCalledWith("/conta");
  });

  it("ao entrar pelo link de confirmação do e-mail", async () => {
    falsos.verifyOtp.mockResolvedValue({ error: null });
    await confirmarLink({}, formulario({ token_hash: "token-de-exemplo-do-link", tipo: "cadastro" }));
    expect(falsos.redirect).toHaveBeenCalledWith("/conta");
  });

  it("o link de nova senha leva para criar a senha, e guarda a volta para depois", async () => {
    falsos.verifyOtp.mockResolvedValue({ error: null });
    await confirmarLink({}, formulario({ token_hash: "token-de-exemplo-do-link", tipo: "senha" }));
    expect(falsos.redirect).toHaveBeenCalledWith("/nova-senha");
    expect(falsos.destinoDepoisDeEntrar).not.toHaveBeenCalled();
  });
});

describe("o botão do link do e-mail", () => {
  const confirmar = () => confirmarLink({}, formulario({ token_hash: "token-de-exemplo-do-link", tipo: "cadastro" }));

  it("com o link vencido ou já usado, dá lugar ao caminho para pedir outro", async () => {
    falsos.verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
    expect(await confirmar()).toMatchObject({ linkVencido: true });
  });

  it("com um erro passageiro, como o limite, fica: o link ainda vale", async () => {
    falsos.verifyOtp.mockResolvedValue({ error: { code: "over_request_rate_limit" } });
    expect(await confirmar()).toMatchObject({ erro: "Muitas tentativas. Espere um pouco e tente de novo.", linkVencido: false });
  });

  it("com um link de formato estranho, vale como vencido", async () => {
    const resultado = await confirmarLink({}, formulario({ token_hash: "<script>", tipo: "cadastro" }));
    expect(resultado).toMatchObject({ linkVencido: true });
    expect(falsos.verifyOtp).not.toHaveBeenCalled();
  });
});

describe("criar a nova senha", () => {
  const novaSenha = formulario({ senha: "praia2026sol", repetir: "praia2026sol" });

  beforeEach(() => {
    falsos.getClaims.mockResolvedValue({ data: { claims: { sub: "id-da-bia" } }, error: null });
    falsos.updateUser.mockResolvedValue({ error: null });
  });

  it("salva, registra e leva ao Início com o aviso \"Senha trocada\"", async () => {
    await salvarNovaSenha({}, novaSenha);
    expect(falsos.updateUser).toHaveBeenCalledWith({ password: "praia2026sol" });
    expect(falsos.registrarAcesso).toHaveBeenCalledWith(expect.anything(), "senha_trocada");
    expect(falsos.redirect).toHaveBeenCalledWith("/?aviso=senha-trocada");
  });

  it("quem tinha saído para entrar de novo antes de apagar a conta volta para Perfil e conta", async () => {
    falsos.destinoDepoisDeEntrar.mockResolvedValue("/conta");
    await salvarNovaSenha({}, novaSenha);
    expect(falsos.redirect).toHaveBeenCalledWith("/conta?aviso=senha-trocada");
  });

  it("sem a sessão do link, diz que o link venceu e não troca nada", async () => {
    falsos.getClaims.mockResolvedValue({ data: null, error: null });
    const estado = await salvarNovaSenha({}, novaSenha);
    expect(estado.erro).toBe("Esse link venceu ou já foi usado. Peça outro.");
    expect(falsos.updateUser).not.toHaveBeenCalled();
    expect(falsos.redirect).not.toHaveBeenCalled();
  });
});
