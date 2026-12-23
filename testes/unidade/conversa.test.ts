import { describe, expect, it } from "vitest";
import {
  ATALHOS,
  comecarConversa,
  NAO_ENTENDI,
  naoEntendeu,
  responder,
  responderAoFiltro,
  responderAoTexto,
  type Chip,
  type Escolha,
} from "@/dominio/conversa";
import { atividade, catalogo, contexto, programa, type AtividadeDeTeste, type ProgramaDeTeste } from "../apoio/assistente";

const CATALOGO = catalogo([
  programa("Museu do Amanhã"),
  programa("Roda de samba", { categoria: "comida_festa", turnos: ["noite"], preco: "de_graca" }),
  programa("Forró na Lapa", { categoria: "comida_festa", turnos: ["noite"] }),
  programa("Feira de São Cristóvão", { categoria: "comida_festa", turnos: ["noite"] }),
  programa("Caminhada na orla", { categoria: "comida_festa", turnos: ["noite"], preco: "de_graca" }),
  programa("Trilha da Pedra Bonita", { categoria: "ar_livre", ao_ar_livre: true, turnos: ["manha"] }),
]);

function escolher(escolha: Escolha, plano = contexto()) {
  return responder<AtividadeDeTeste, ProgramaDeTeste>(escolha, plano, CATALOGO);
}

/** Um pedido escrito que as palavras-chave entendem. */
function entendido(frase: string) {
  const resposta = responderAoTexto<AtividadeDeTeste, ProgramaDeTeste>(frase, contexto(), CATALOGO);
  if (!resposta) throw new Error(`As palavras-chave não entenderam "${frase}"`);
  return resposta;
}

function chip(chips: readonly Chip[], rotulo: string): Escolha {
  const achado = chips.find((candidato) => candidato.rotulo === rotulo);
  if (!achado) throw new Error(`Sem o botão "${rotulo}": ${chips.map((candidato) => candidato.rotulo).join(", ")}`);
  return achado.escolha;
}

const rotulos = (chips: readonly Chip[]) => chips.map((candidato) => candidato.rotulo);

describe("começo da conversa", () => {
  it("abre com os atalhos e a pergunta proativa da vez", () => {
    const [abertura, pergunta] = comecarConversa(contexto());
    expect(abertura.texto).toBe("Hoje à tarde está livre. Quer uma ideia?");
    expect(rotulos(abertura.chips)).toEqual(rotulos(ATALHOS));
    expect(pergunta.texto).toContain("ceia de Natal");
    expect(rotulos(pergunta.chips)).toEqual(["Sim, deixa livre", "Não precisa"]);
  });

  it("depois das férias, só a abertura, sem atalhos", () => {
    const conversa = comecarConversa(contexto([], { agora: new Date("2027-01-02T15:00:00Z") }));
    expect(conversa).toHaveLength(1);
    expect(conversa[0].chips).toEqual([]);
  });
});

describe("Quero algo para…", () => {
  it("pergunta o dia, o turno e o tipo, e responde com até três programas", () => {
    const dias = escolher({ tipo: "quero_algo" }).resposta;
    expect(dias.texto).toBe("Para qual dia?");
    expect(rotulos(dias.chips)).toEqual(["Hoje", "Amanhã", "Qui, 24", "Sex, 25", "Sáb, 26"]);

    const turnos = escolher(chip(dias.chips, "Sáb, 26")).resposta;
    expect(rotulos(turnos.chips)).toEqual(["Manhã", "Tarde", "Noite", "Tanto faz"]);

    const tipos = escolher(chip(turnos.chips, "Noite")).resposta;
    expect(rotulos(tipos.chips)).toEqual(["Ao ar livre", "Cultura", "Comer bem", "Descansar", "Tanto faz"]);

    const programas = escolher(chip(tipos.chips, "Comer bem")).resposta;
    expect(programas.texto).toBe("Achei três programas para sábado, 26, à noite.");
    expect(programas.opcoes.map((opcao) => opcao.tipo === "programa" && opcao.programa.id)).toEqual([
      "Roda de samba",
      "Forró na Lapa",
      "Feira de São Cristóvão",
    ]);
    expect(rotulos(programas.chips)).toEqual(["Mostrar outros", "Começar de novo"]);

    const outros = escolher(chip(programas.chips, "Mostrar outros")).resposta;
    expect(outros.texto).toBe("Mais um programa para sábado, 26, à noite.");
    expect(rotulos(outros.chips)).toEqual(["Começar de novo"]);
  });

  it("sem programa para o pedido, oferece afrouxar o pedido", () => {
    const resposta = entendido("trilha no sábado à noite");
    expect(resposta.texto).toBe("Não achei programa para sábado, 26, à noite.");
    expect(rotulos(resposta.chips)).toEqual(["Qualquer turno", "Qualquer tipo", "Começar de novo"]);
  });
});

describe("texto livre", () => {
  it("um pedido entendido vira a mesma resposta dos botões, com o preço", () => {
    const resposta = entendido("quero algo de graça pra amanhã à noite");
    expect(resposta.texto).toBe("Achei dois programas para amanhã à noite. Todos de graça.");
  });

  it("um programa pelo nome responde onde ele cabe", () => {
    const resposta = entendido("museu do amanhã");
    expect(resposta.texto).toBe("Museu do Amanhã cabe na terça, 22, à tarde.");
  });

  it("um dia fora das férias diz quando são as férias", () => {
    expect(entendido("samba no dia 5").texto).toBe(
      "Esse dia não está nas férias, que vão de 21 a 31 de dezembro.",
    );
  });

  describe("e se chover, escrito", () => {
    const trilha = (data: string) => atividade(`trilha-${data}`, data, "manha", { ao_ar_livre: true });
    const perguntar = (frase: string, atividades = [trilha("2026-12-23")]) =>
      responderAoTexto<AtividadeDeTeste, ProgramaDeTeste>(frase, contexto(atividades), CATALOGO);

    it("com o dia, mostra as trocas dele, como o botão do dia", () => {
      const resposta = perguntar("E se chover amanhã?");
      expect(resposta?.texto).toBe("Amanhã tem um programa ao ar livre. Se chover, dá para trocar:");
      expect(resposta?.opcoes).toMatchObject([
        { tipo: "troca", atividade: { id: "trilha-2026-12-23" }, programa: { id: "Museu do Amanhã" } },
      ]);
    });

    it("sozinho, é entendido pelas palavras-chave e não vai para a IA", () => {
      expect(perguntar("e se chover?", [])?.texto).toBe(
        "Nenhum programa ao ar livre pela frente. Se chover, o plano continua de pé.",
      );
    });

    it("o amanhã do Museu do Amanhã não vira o dia da chuva", () => {
      expect(perguntar("e se chover no museu do amanhã sexta?", [trilha("2026-12-25")])?.texto).toBe(
        "Sexta, 25, tem um programa ao ar livre. Se chover, dá para trocar:",
      );
    });

    it("num dia sem programa ao ar livre, diz que o plano continua de pé", () => {
      expect(perguntar("caso chova na sexta?")?.texto).toBe(
        "Sexta, 25, não tem programa ao ar livre para trocar. Se chover, o plano continua de pé.",
      );
    });

    it("sem o dia, pergunta qual, como o botão", () => {
      const resposta = perguntar("e se tiver chuva?");
      expect(resposta?.texto).toBe("Para qual dia?");
      expect(rotulos(resposta?.chips ?? [])).toEqual(["Amanhã"]);
    });

    it("no fim de semana, pergunta qual dos dois dias", () => {
      const resposta = perguntar("e se chover no fim de semana?", [trilha("2026-12-26"), trilha("2026-12-27")]);
      expect(resposta?.texto).toBe("Para qual dia?");
      expect(rotulos(resposta?.chips ?? [])).toEqual(["Sáb, 26", "Dom, 27"]);
    });

    it("no fim de semana com programa ao ar livre só no sábado, já mostra as trocas dele", () => {
      const resposta = perguntar("e se chover no fim de semana?", [trilha("2026-12-26")]);
      expect(resposta?.texto).toBe("Sábado, 26, tem um programa ao ar livre. Se chover, dá para trocar:");
      expect(resposta?.opcoes).toMatchObject([{ tipo: "troca", atividade: { id: "trilha-2026-12-26" } }]);
    });

    it("no fim de semana sem programa ao ar livre, o plano continua de pé", () => {
      expect(perguntar("e se chover no fim de semana?", [])?.texto).toBe(
        "O fim de semana não tem programa ao ar livre para trocar. Se chover, o plano continua de pé.",
      );
    });

    it("um dia fora das férias diz quando são as férias", () => {
      expect(perguntar("e se chover no dia 5?")?.texto).toBe(
        "Esse dia não está nas férias, que vão de 21 a 31 de dezembro.",
      );
    });
  });

  it("o que as palavras-chave não entendem fica para a tela decidir (a IA, com conta)", () => {
    expect(responderAoTexto("quero voar de asa delta", contexto(), CATALOGO)).toBeNull();
  });

  it("um filtro vindo da IA vira a mesma resposta dos botões", () => {
    const filtro = { dias: ["2026-12-23"], turno: "noite", categoria: "comida_festa", gosto: null, preco: "de_graca", programaId: null } as const;
    const resposta = responderAoFiltro<AtividadeDeTeste, ProgramaDeTeste>(filtro, contexto(), CATALOGO);
    expect(resposta.texto).toBe("Achei dois programas para amanhã à noite. Todos de graça.");
  });

  it("o que ninguém entende, diz com honestidade o porquê e oferece os botões", () => {
    const naoEntendi = naoEntendeu("nao_entendi");
    expect(naoEntendi.texto).toBe(NAO_ENTENDI);
    expect(rotulos(naoEntendi.chips)).toEqual(rotulos(ATALHOS));
    expect(naoEntendeu("limite_da_pessoa").texto).toMatch(/^Por hoje você já fez os pedidos escritos/);
    expect(naoEntendeu("cota_do_site").texto).toMatch(/^Por hoje acabou a cota grátis da IA/);
    expect(rotulos(naoEntendeu("cota_do_site").chips)).toEqual(rotulos(ATALHOS));
    expect(naoEntendeu("fora_do_ar").texto).toMatch(/^Não consegui falar agora com a IA/);
    expect(rotulos(naoEntendeu("fora_do_ar").chips)).toEqual(rotulos(ATALHOS));
  });

  it("com a sessão que acabou, diz isso e não oferece botões: a página está indo para Entrar", () => {
    const sessaoAcabou = naoEntendeu("sessao_acabou");
    expect(sessaoAcabou.texto).toBe("Sua sessão terminou. Entre de novo para continuar.");
    expect(sessaoAcabou.chips).toEqual([]);
  });

  describe("pedido de vários dias", () => {
    const deGracaANoite = { turno: "noite", categoria: null, gosto: null, preco: "de_graca", programaId: null } as const;

    function textoPara(dias: string[], turno: "noite" | null = "noite") {
      const filtro = { ...deGracaANoite, dias, turno };
      return responderAoFiltro<AtividadeDeTeste, ProgramaDeTeste>(filtro, contexto(), CATALOGO).texto;
    }

    it("um sábado e o domingo seguinte são o fim de semana", () => {
      expect(entendido("algo de graça no fim de semana à noite").texto).toBe(
        "Achei dois programas para o fim de semana, à noite. Todos de graça.",
      );
      expect(textoPara(["2026-12-26", "2026-12-27"], null)).toMatch(/ para o fim de semana\. /);
    });

    it("outros dias, como os três próximos que a IA entende, não viram fim de semana", () => {
      expect(textoPara(["2026-12-23", "2026-12-24", "2026-12-25"])).toBe(
        "Achei dois programas para os dias que você pediu, à noite. Todos de graça.",
      );
      expect(textoPara(["2026-12-27", "2026-12-28"])).toMatch(/ para os dias que você pediu, à noite\. /);
    });
  });
});

describe("ações", () => {
  it("deixar um turno livre pede o bloqueio à tela, sem gravar nada aqui", () => {
    const dias = escolher({ tipo: "deixar_livre" }).resposta;
    const turnos = escolher(chip(dias.chips, "Sáb, 26")).resposta;
    const resultado = escolher(chip(turnos.chips, "Tarde"));
    expect(resultado.acao).toEqual({ tipo: "bloquear", data: "2026-12-26", turno: "tarde", motivo: null });
    expect(resultado.resposta.texto).toBe("Pronto: sábado, 26, à tarde fica livre. Não vou sugerir nada para esse turno.");
  });

  it("aceitar a pergunta do Natal bloqueia a tarde com o motivo", () => {
    const [, pergunta] = comecarConversa(contexto());
    expect(escolher(chip(pergunta.chips, "Sim, deixa livre")).acao).toEqual({
      tipo: "bloquear",
      data: "2026-12-24",
      turno: "tarde",
      motivo: "Preparativos da ceia de Natal",
    });
  });

  it("Não precisa guarda a pergunta como dispensada", () => {
    const [, pergunta] = comecarConversa(contexto());
    expect(escolher(chip(pergunta.chips, "Não precisa")).acao).toEqual({
      tipo: "dispensar_pergunta",
      id: "deixar_livre:2026-12-24",
    });
  });

  it("um dia acima do ritmo lista os programas dele para mover", () => {
    const diaCheio = contexto([
      atividade("praia", "2026-12-23", "manha"),
      atividade("museu", "2026-12-23", "tarde"),
      atividade("show", "2026-12-23", "noite"),
    ]);
    const natalEReveillon = new Set(["deixar_livre:2026-12-24", "deixar_livre:2026-12-31"]);
    const [, pergunta] = comecarConversa(diaCheio, natalEReveillon);
    const { resposta } = escolher(chip(pergunta.chips, "Ver os programas"), diaCheio);
    expect(resposta.texto).toBe("Estes são os programas de amanhã. Qual vai para o Se der tempo?");
    expect(resposta.opcoes.map((opcao) => opcao.tipo === "mover" && opcao.atividade.id)).toEqual([
      "praia",
      "museu",
      "show",
    ]);
  });

  it("e se chover troca o programa ao ar livre por um coberto", () => {
    const comTrilha = contexto([atividade("trilha", "2026-12-23", "manha", { ao_ar_livre: true })]);
    const dias = escolher({ tipo: "chuva" }, comTrilha).resposta;
    expect(rotulos(dias.chips)).toEqual(["Amanhã"]);
    const { resposta } = escolher(chip(dias.chips, "Amanhã"), comTrilha);
    expect(resposta.texto).toBe("Amanhã tem um programa ao ar livre. Se chover, dá para trocar:");
    expect(resposta.opcoes).toMatchObject([{ tipo: "troca", atividade: { id: "trilha" }, programa: { id: "Museu do Amanhã" } }]);
  });

  it("conversar não muda nada no plano", () => {
    const atividades = Object.freeze([atividade("praia", "2026-12-23", "manha", { ao_ar_livre: true })]);
    const plano = { ...contexto(), atividades, bloqueados: Object.freeze([]) };
    const escolhas: Escolha[] = [
      { tipo: "quero_algo" },
      { tipo: "falta_planejar" },
      { tipo: "deixar_livre" },
      { tipo: "chuva" },
      { tipo: "dia", para: "chuva", data: "2026-12-23" },
      { tipo: "turno_livre", data: "2026-12-26", turno: "tarde" },
    ];
    for (const escolha of escolhas) escolher(escolha, plano);
    responderAoTexto("samba amanhã à noite", plano, CATALOGO);
    expect(plano.atividades).toEqual([atividade("praia", "2026-12-23", "manha", { ao_ar_livre: true })]);
    expect(plano.bloqueados).toEqual([]);
  });
});

describe("O que falta planejar?", () => {
  it("lista os dias com turno livre e oferece sugerir para cada um", () => {
    const { resposta } = escolher({ tipo: "falta_planejar" });
    expect(resposta.texto).toBe(
      "Ainda têm turno livre: hoje (tarde e noite); amanhã (manhã, tarde e noite); quinta, 24 (manhã, tarde e noite); " +
        "sexta, 25 (manhã, tarde e noite). E mais 6 dias.",
    );
    expect(rotulos(resposta.chips)).toEqual(["Sugerir para hoje", "Sugerir para amanhã", "Sugerir para qui, 24", "Começar de novo"]);
  });
});
