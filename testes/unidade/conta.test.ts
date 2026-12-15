import { describe, expect, it } from "vitest";
import {
  codigoDaVolta,
  confirmacaoDeLink,
  entradaNaConta,
  erroDoGoogle,
  errosDosCampos,
  novaConta,
  novaSenha,
  REGRA_DA_SENHA,
  tokenDoCaptcha,
} from "@/esquemas/conta";
import {
  ERRO_INESPERADO_NA_CONTA,
  MENSAGEM_DO_ERRO_DO_GOOGLE,
  mensagemDoAvisoDepoisDeEntrar,
  mensagemDoErroDeConta,
} from "@/servidor/acoes/mensagens-de-conta";
import { nomeDaPessoa, primeiroNome } from "@/servidor/nome-da-pessoa";

describe("criar conta", () => {
  const valida = { nome: "Bia", email: "bia@exemplo.com", senha: "praia2026sol" };

  it("aceita nome, e-mail e uma senha com letras e números", () => {
    expect(novaConta.parse(valida)).toEqual(valida);
  });

  it("limpa o e-mail: sem espaços nas pontas e em minúsculas", () => {
    expect(novaConta.parse({ ...valida, email: "  Bia@Exemplo.COM " }).email).toBe("bia@exemplo.com");
  });

  it.each([
    ["curta", "praia1"],
    ["só letras", "praiaesolmar"],
    ["só números", "12345678901"],
  ])("recusa senha %s, com a regra na mensagem", (_caso, senha) => {
    const resultado = novaConta.safeParse({ ...valida, senha });
    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(errosDosCampos(resultado.error).senha).toBe(REGRA_DA_SENHA);
  });

  it("aceita letras com acento na regra de letras", () => {
    expect(novaConta.safeParse({ ...valida, senha: "ãéíõúç12345" }).success).toBe(true);
  });

  it("recusa senha acima de 72 caracteres, que o bcrypt cortaria sem avisar", () => {
    expect(novaConta.safeParse({ ...valida, senha: `a1${"x".repeat(71)}` }).success).toBe(false);
  });

  it("recusa campo a mais, como um dono forjado", () => {
    expect(novaConta.safeParse({ ...valida, dono_id: "outra-pessoa" }).success).toBe(false);
  });

  it("mostra um erro por campo, o primeiro de cada um", () => {
    const resultado = novaConta.safeParse({ nome: " ", email: "sem-arroba", senha: "x" });
    expect(resultado.success).toBe(false);
    if (resultado.success) return;
    expect(Object.keys(errosDosCampos(resultado.error)).sort()).toEqual(["email", "nome", "senha"]);
  });
});

describe("entrar", () => {
  it("não confere a regra da senha: uma senha antiga, de antes de uma regra nova, continua valendo", () => {
    expect(entradaNaConta.safeParse({ email: "bia@exemplo.com", senha: "antiga" }).success).toBe(true);
  });

  it("pede a senha", () => {
    const resultado = entradaNaConta.safeParse({ email: "bia@exemplo.com", senha: "" });
    expect(resultado.success).toBe(false);
  });
});

describe("nova senha", () => {
  it("as duas senhas precisam ser iguais, e o erro aparece no segundo campo", () => {
    const resultado = novaSenha.safeParse({ senha: "serra2027frio", repetir: "serra2027fria" });
    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(errosDosCampos(resultado.error)).toEqual({ repetir: "As duas senhas precisam ser iguais." });
  });
});

describe("o link dos e-mails", () => {
  // Valor de mentira com cara de exemplo: um hash aleatório aqui faz a varredura de segredos do CI achar que é uma chave.
  const TOKEN_DE_EXEMPLO = "token-de-exemplo-do-link";

  it("aceita os dois tipos que os modelos de e-mail mandam", () => {
    for (const tipo of ["cadastro", "senha"]) {
      expect(confirmacaoDeLink.safeParse({ token_hash: TOKEN_DE_EXEMPLO, tipo }).success).toBe(true);
    }
  });

  it("recusa tipo desconhecido e token com caracteres estranhos", () => {
    expect(confirmacaoDeLink.safeParse({ token_hash: TOKEN_DE_EXEMPLO, tipo: "convite" }).success).toBe(false);
    expect(confirmacaoDeLink.safeParse({ token_hash: "a1b2c3'; drop table--", tipo: "senha" }).success).toBe(false);
  });
});

describe("mensagens dos erros do Supabase Auth", () => {
  it("senha errada e e-mail sem conta dão a mesma mensagem", () => {
    expect(mensagemDoErroDeConta("invalid_credentials")).toBe("E-mail ou senha incorretos.");
  });

  it("código desconhecido ou ausente vira a mensagem genérica", () => {
    expect(mensagemDoErroDeConta("algo_novo")).toBe(ERRO_INESPERADO_NA_CONTA);
    expect(mensagemDoErroDeConta(undefined)).toBe(ERRO_INESPERADO_NA_CONTA);
  });

  it("CAPTCHA recusado pede para recarregar a página, sem culpar a pessoa", () => {
    expect(mensagemDoErroDeConta("captcha_failed")).toBe(
      "A conferência de segurança não passou. Recarregue a página e tente de novo.",
    );
  });
});

describe("o aviso pelo endereço depois de entrar", () => {
  it("\"senha-trocada\" mostra o aviso da tela 13", () => {
    expect(mensagemDoAvisoDepoisDeEntrar("senha-trocada")).toBe("Senha trocada.");
  });

  it("o texto nunca vem do endereço: valor fora da lista não mostra nada", () => {
    for (const parametro of [undefined, "", "Sua conta foi invadida", ["senha-trocada", "x"]]) {
      expect(mensagemDoAvisoDepoisDeEntrar(parametro)).toBeUndefined();
    }
  });
});

describe("o token do CAPTCHA", () => {
  it("aceita um token do Turnstile", () => {
    expect(tokenDoCaptcha.safeParse("XXXX.DUMMY.TOKEN.XXXX").success).toBe(true);
  });

  it("não repassa token vazio nem maior que os 2048 caracteres do Turnstile", () => {
    expect(tokenDoCaptcha.safeParse("").success).toBe(false);
    expect(tokenDoCaptcha.safeParse("x".repeat(2049)).success).toBe(false);
  });
});

describe("entrar com Google", () => {
  it("aceita o código da volta e recusa código ausente ou com caracteres estranhos", () => {
    expect(codigoDaVolta.safeParse("6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b").success).toBe(true);
    expect(codigoDaVolta.safeParse(null).success).toBe(false);
    expect(codigoDaVolta.safeParse("abc").success).toBe(false);
    expect(codigoDaVolta.safeParse("6f1c2a9e<script>").success).toBe(false);
  });

  it("só mostra em Entrar os avisos conhecidos, cada um com sua mensagem", () => {
    expect(erroDoGoogle.safeParse("google").success).toBe(true);
    expect(erroDoGoogle.safeParse("qualquer-coisa").success).toBe(false);
    expect(erroDoGoogle.safeParse(undefined).success).toBe(false);
    expect(MENSAGEM_DO_ERRO_DO_GOOGLE["muitas-tentativas"]).toBe(mensagemDoErroDeConta("over_request_rate_limit"));
  });
});

describe("o nome da pessoa", () => {
  it("usa o nome do Criar conta antes do que o Google manda", () => {
    expect(nomeDaPessoa({ nome: " Bia ", full_name: "Beatriz Souza" })).toBe("Bia");
  });

  it("usa o nome do Google para quem entrou com o Google", () => {
    expect(nomeDaPessoa({ full_name: "Beatriz Souza", name: "Beatriz" })).toBe("Beatriz Souza");
    expect(nomeDaPessoa({ name: "Beatriz" })).toBe("Beatriz");
  });

  it("não tem nome sem nome nenhum, com nome em branco ou que não é texto", () => {
    expect(nomeDaPessoa(undefined)).toBeNull();
    expect(nomeDaPessoa({ nome: "   ", full_name: 42 })).toBeNull();
  });

  it("a saudação usa só o primeiro nome", () => {
    expect(primeiroNome("Beatriz Souza")).toBe("Beatriz");
    expect(primeiroNome("  Ana   Maria  Lima ")).toBe("Ana");
    expect(primeiroNome("Bia")).toBe("Bia");
  });
});
