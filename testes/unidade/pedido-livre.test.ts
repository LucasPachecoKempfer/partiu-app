import { describe, expect, it } from "vitest";
import { IDEIAS_GENERICAS } from "@/catalogo";
import { FLORIANOPOLIS } from "@/catalogo/destinos/florianopolis";
import { FORTALEZA } from "@/catalogo/destinos/fortaleza";
import { FOZ_DO_IGUACU } from "@/catalogo/destinos/foz-do-iguacu";
import { MACEIO } from "@/catalogo/destinos/maceio";
import { NATAL } from "@/catalogo/destinos/natal";
import { PORTO_DE_GALINHAS } from "@/catalogo/destinos/porto-de-galinhas";
import { PORTO_SEGURO } from "@/catalogo/destinos/porto-seguro";
import { RECIFE } from "@/catalogo/destinos/recife";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import { SALVADOR } from "@/catalogo/destinos/salvador";
import type { Destino } from "@/catalogo/esquema";
import {
  entenderPedido,
  falaDeChuva,
  FILTRO_VAZIO,
  normalizar,
  saoUmFimDeSemana,
  type ContextoDoPedido,
} from "@/dominio/pedido-livre";

// Férias de segunda, 21, a quinta, 31 de dezembro de 2026; hoje é terça, 22.
const CONTEXTO = {
  viagem: { data_inicio: "2026-12-21", data_fim: "2026-12-31" },
  hoje: "2026-12-22",
  programas: [
    { id: "arpoador", titulo: "Pôr do sol no Arpoador" },
    { id: "copacabana", titulo: "Praia de Copacabana" },
    { id: "bondinho", titulo: "Bondinho do Pão de Açúcar" },
  ],
};

function entender(frase: string, contexto: ContextoDoPedido = CONTEXTO) {
  return entenderPedido(frase, contexto);
}

describe("entenderPedido", () => {
  it("entende dia da semana, turno e tipo, como no exemplo da tela", () => {
    expect(entender("museu na segunda à tarde")).toEqual({
      ...FILTRO_VAZIO,
      dias: ["2026-12-28"],
      turno: "tarde",
      categoria: "cultura",
      gosto: "museus",
    });
  });

  it("entende amanhã, a noite e o preço, sem ligar para acento e pontuação", () => {
    expect(entender("Quero algo pra AMANHÃ à noite, nada muito caro!")).toMatchObject({
      dias: ["2026-12-23"],
      turno: "noite",
      preco: "barato",
    });
  });

  it("não confunde o amanhã com a manhã", () => {
    expect(entender("amanhã")).toMatchObject({ dias: ["2026-12-23"], turno: null });
    expect(entender("amanhã de manhã")).toMatchObject({ dias: ["2026-12-23"], turno: "manha" });
  });

  it("entende hoje e depois de amanhã", () => {
    expect(entender("hoje")?.dias).toEqual(["2026-12-22"]);
    expect(entender("depois de amanhã")?.dias).toEqual(["2026-12-24"]);
  });

  it("o fim de semana é o próximo sábado e domingo das férias", () => {
    expect(entender("algo de graça pro fim de semana")).toMatchObject({
      dias: ["2026-12-26", "2026-12-27"],
      preco: "de_graca",
    });
  });

  it("dia 28 é o próximo dia 28 das férias", () => {
    expect(entender("o que fazer no dia 28?")?.dias).toEqual(["2026-12-28"]);
  });

  it("um dia fora das férias vira lista vazia, para o assistente dizer que não está nas férias", () => {
    expect(entender("no dia 5")?.dias).toEqual([]);
    const antesDasFerias = { ...CONTEXTO, hoje: "2026-12-10" };
    expect(entender("hoje à noite", antesDasFerias)).toMatchObject({ dias: [], turno: "noite" });
  });

  it("barzinho é vida noturna, e não comida", () => {
    expect(entender("um barzinho")).toMatchObject({ categoria: "comida_festa", gosto: "vida_noturna" });
    expect(entender("lugar bom para comer")).toMatchObject({ categoria: "comida_festa", gosto: "comer_bem" });
  });

  it("acha um programa do catálogo pelo nome", () => {
    expect(entender("quero ver o Arpoador")?.programaId).toBe("arpoador");
    expect(entender("pão de açúcar no sábado")).toMatchObject({ programaId: "bondinho", dias: ["2026-12-26"] });
  });

  it("o nome inteiro de um programa sai da frase: Museu do Amanhã não é um pedido para amanhã", () => {
    const comMuseu = { ...CONTEXTO, programas: [...CONTEXTO.programas, { id: "museu", titulo: "Museu do Amanhã" }] };
    expect(entender("museu do amanhã à noite", comMuseu)).toMatchObject({ programaId: "museu", dias: null, turno: "noite" });
    expect(entender("o que fazer amanhã?", comMuseu)).toMatchObject({ programaId: null, dias: ["2026-12-23"] });
  });

  it("ganha o programa com mais palavras do nome na frase, mesmo depois no catálogo", () => {
    const comOLeme = { ...CONTEXTO, programas: [...CONTEXTO.programas, { id: "leme", titulo: "Caminhada do Leme ao Arpoador" }] };
    expect(entender("arpoador saindo do leme", comOLeme)?.programaId).toBe("leme");
  });

  it("palavra de preço no nome não escolhe o programa", () => {
    const comConcerto = { ...CONTEXTO, programas: [{ id: "concerto", titulo: "Concerto gratuito no Aterro" }] };
    expect(entender("algo gratuito", comConcerto)).toMatchObject({ programaId: null, preco: "de_graca" });
    expect(entender("um concerto", comConcerto)?.programaId).toBe("concerto");
  });

  it("uma palavra de tipo não escolhe programa: praia é o tipo, não a Praia de Copacabana", () => {
    expect(entender("praia")).toMatchObject({ programaId: null, categoria: "ar_livre", gosto: "praia" });
  });

  it("palavra de ligação, de dia ou genérica não confirma uma palavra fraca", () => {
    const lagoas = {
      ...CONTEXTO,
      programas: [
        { id: "volta", titulo: "Volta pela lagoa amanhã", local: "Centro" },
        { id: "azul", titulo: "Lagoa azul", local: "Norte" },
      ],
    };
    expect(entender("dar uma volta pela lagoa", lagoas)?.programaId ?? null).toBeNull();
    expect(entender("lagoa amanhã", lagoas)?.programaId ?? null).toBeNull();
  });

  it("cidade e casa, sozinhas, não escolhem o programa nem quando estão num lugar só", () => {
    const umDeCada = {
      ...CONTEXTO,
      programas: [
        { id: "casa", titulo: "Casa do Artista", local: "Centro" },
        { id: "cidade", titulo: "Cidade das Artes", local: "Barra" },
      ],
    };
    expect(entender("ficar em casa", umDeCada)?.programaId ?? null).toBeNull();
    expect(entender("um passeio pela cidade", umDeCada)?.programaId ?? null).toBeNull();
    expect(entender("casa do artista amanhã", umDeCada)?.programaId).toBe("casa");
  });

  describe("com o catálogo de verdade", () => {
    function comO(destino: Destino): ContextoDoPedido {
      return { ...CONTEXTO, programas: [...destino.programas, ...IDEIAS_GENERICAS] };
    }

    /** Lança erro se o título mudar no catálogo: sem isso, undefined igual a undefined passaria calado. */
    function programaDe(destino: Destino, titulo: string) {
      const programa = destino.programas.find((candidato) => candidato.titulo === titulo);
      if (!programa) throw new Error(`Sem "${titulo}" no catálogo de ${destino.nome}`);
      return programa.id;
    }

    it("pedido de tipo, de preço ou genérico não vira um programa", () => {
      for (const frase of [
        "algo ao ar livre amanhã",
        "quero algo mais barato",
        "um passeio pela cidade",
        "algo perto do hotel",
        "uma tarde livre",
        "algo com calma",
        "dar uma volta",
        "um passeio no bairro",
        "uma coisa nova",
      ]) {
        expect(entender(frase, comO(RIO_DE_JANEIRO))?.programaId ?? null, frase).toBeNull();
      }
      expect(entender("um passeio pelas praias", comO(NATAL))).toMatchObject({ programaId: null, gosto: "praia" });
    });

    it("um tipo de lugar que está em vários nomes, sozinho, não escolhe um deles", () => {
      expect(entender("uma ilha amanhã", comO(FLORIANOPOLIS))).toMatchObject({ programaId: null, dias: ["2026-12-23"] });
      expect(entender("ir à lagoa", comO(FLORIANOPOLIS))?.programaId ?? null).toBeNull();
    });

    it("um tipo de lugar acha o programa quando é o único lugar do destino com ele, sem contar as ideias genéricas", () => {
      expect(entender("passeio na lagoa amanhã", comO(RIO_DE_JANEIRO))).toMatchObject({
        programaId: programaDe(RIO_DE_JANEIRO, "Volta na Lagoa Rodrigo de Freitas"),
        dias: ["2026-12-23"],
      });
      expect(entender("uma ilha", comO(SALVADOR))?.programaId).toBe(programaDe(SALVADOR, "Ilha dos Frades de escuna"));
      expect(entender("ir numa ilha", comO(PORTO_DE_GALINHAS))?.programaId).toBe(
        programaDe(PORTO_DE_GALINHAS, "Ilha de Santo Aleixo"),
      );
      // As ideias genéricas também têm "mercado" e "piscina" no nome, e não atrapalham.
      expect(entender("um mercado", comO(SALVADOR))?.programaId).toBe(programaDe(SALVADOR, "Mercado Modelo"));
      expect(entender("compras no mercado", comO(RECIFE))?.programaId).toBe(programaDe(RECIFE, "Mercado da Ribeira"));
      expect(entender("uma piscina", comO(PORTO_DE_GALINHAS))?.programaId).toBe(
        programaDe(PORTO_DE_GALINHAS, "Piscina natural de Muro Alto"),
      );
    });

    it("um passeio pela cidade não é a Cidade da Música, e casa de shows é vida noturna, não a Casa da Cultura", () => {
      expect(entender("um passeio pela cidade", comO(SALVADOR))?.programaId ?? null).toBeNull();
      expect(entender("uma casa de shows", comO(RECIFE))).toMatchObject({ programaId: null, gosto: "vida_noturna" });
    });

    it("uma palavra fraca acha o programa junto com outra palavra do mesmo nome, mesmo que seja de tipo ou de turno", () => {
      expect(entender("cidade da música", comO(SALVADOR))?.programaId).toBe(programaDe(SALVADOR, "Cidade da Música da Bahia"));
      expect(entender("noite na lagoa", comO(FLORIANOPOLIS))?.programaId).toBe(
        programaDe(FLORIANOPOLIS, "Noite na Lagoa da Conceição"),
      );
      expect(entender("piscinas naturais", comO(MACEIO))?.programaId).toBe(
        programaDe(MACEIO, "Jangada até as piscinas naturais da Pajuçara"),
      );
      expect(entender("almoço na lagoa", comO(FLORIANOPOLIS))?.programaId).toBe(
        programaDe(FLORIANOPOLIS, "Almoço na Costa da Lagoa, de barco"),
      );
    });

    it("uma palavra que só descreve não acha o programa sozinha", () => {
      for (const [frase, destino] of [
        ["um passeio na cidade alta", PORTO_SEGURO],
        ["uma praia vermelha", PORTO_SEGURO],
        ["uma vermelha", PORTO_SEGURO],
        ["uma vista bonita", RIO_DE_JANEIRO],
        ["um almoço demorado", RIO_DE_JANEIRO],
        ["algo para este sábado", FOZ_DO_IGUACU],
        ["estou com pressa", RIO_DE_JANEIRO],
      ] as const) {
        expect(entender(frase, comO(destino))?.programaId ?? null, frase).toBeNull();
      }
    });

    it("uma palavra que só descreve acha o programa junto de qualquer outra palavra do nome", () => {
      // "coroa" sozinha acharia a Coroa Alta, que vem antes: é o "vermelha" que decide.
      expect(entender("coroa vermelha amanhã", comO(PORTO_SEGURO))).toMatchObject({
        programaId: programaDe(PORTO_SEGURO, "Coroa Vermelha"),
        dias: ["2026-12-23"],
      });
      // "pedra" sozinha acharia a Pedra do Telégrafo.
      expect(entender("pedra bonita", comO(RIO_DE_JANEIRO))?.programaId).toBe(
        programaDe(RIO_DE_JANEIRO, "Voo de asa-delta da Pedra Bonita"),
      );
      // Com uma palavra de tipo, uma curta ou uma sem lugar, que sozinhas também não acham nada.
      expect(entender("praia mole", comO(FLORIANOPOLIS))?.programaId).toBe(programaDe(FLORIANOPOLIS, "Praia Mole"));
      expect(entender("rio vermelho", comO(SALVADOR))?.programaId).toBe(programaDe(SALVADOR, "Casa do Rio Vermelho"));
      expect(entender("centro histórico amanhã", comO(FORTALEZA))?.programaId).toBe(
        programaDe(FORTALEZA, "Centro histórico e Theatro José de Alencar"),
      );
      expect(entender("um passeio pelo centro histórico", comO(FLORIANOPOLIS))?.programaId).toBe(
        programaDe(FLORIANOPOLIS, "Centro histórico e Praça XV"),
      );
      const trilhaCurta = IDEIAS_GENERICAS.find((ideia) => ideia.titulo === "Trilha curta perto da cidade")?.id;
      expect(entender("uma trilha curta", comO(RIO_DE_JANEIRO))?.programaId).toBe(trilhaCurta);
      expect(entender("praias do norte da ilha", comO(FLORIANOPOLIS))?.programaId).toBe(
        programaDe(FLORIANOPOLIS, "Praias de mar calmo do norte"),
      );
    });

    it("teatro, como se escreve hoje, acha o Theatro Municipal, e ao vivo ainda acha a música ao vivo", () => {
      expect(entender("teatro municipal", comO(RIO_DE_JANEIRO))?.programaId).toBe(
        programaDe(RIO_DE_JANEIRO, "Theatro Municipal"),
      );
      const musicaAoVivo = IDEIAS_GENERICAS.find((ideia) => ideia.titulo === "Música ao vivo num bar")?.id;
      expect(entender("som ao vivo", comO(RIO_DE_JANEIRO))?.programaId).toBe(musicaAoVivo);
    });

    it("bate-volta acha o do destino, que vem antes das ideias genéricas, e num destino sem bate-volta acha o genérico", () => {
      expect(entender("um bate-volta", comO(MACEIO))?.programaId).toBe(programaDe(MACEIO, "Bate-volta a Maragogi"));
      const bateVoltaGenerico = IDEIAS_GENERICAS.find((ideia) => ideia.titulo === "Bate-volta a uma cidade vizinha")?.id;
      expect(entender("quero fazer um bate-volta", comO(RIO_DE_JANEIRO))?.programaId).toBe(bateVoltaGenerico);
    });

    it("o nome escrito inteiro sai da frase: mercado modelo não vira compras, casa da cultura não vira cultura", () => {
      expect(entender("casa da cultura amanhã", comO(RECIFE))).toMatchObject({
        programaId: programaDe(RECIFE, "Casa da Cultura"),
        categoria: null,
        dias: ["2026-12-23"],
      });
      expect(entender("mercado modelo", comO(SALVADOR))).toMatchObject({
        programaId: programaDe(SALVADOR, "Mercado Modelo"),
        gosto: null,
      });
    });

    it("o nome próprio que está em vários programas acha o primeiro do catálogo, a não ser que a frase tenha mais palavras do nome de outro", () => {
      expect(entender("copacabana amanhã", comO(RIO_DE_JANEIRO))).toMatchObject({
        programaId: programaDe(RIO_DE_JANEIRO, "Praia de Copacabana"),
        dias: ["2026-12-23"],
      });
      expect(entender("quero ver as cataratas", comO(FOZ_DO_IGUACU))?.programaId).toBe(
        programaDe(FOZ_DO_IGUACU, "Cataratas do Iguaçu, lado brasileiro"),
      );
      expect(entender("o forte em copacabana", comO(RIO_DE_JANEIRO))?.programaId).toBe(
        programaDe(RIO_DE_JANEIRO, "Forte de Copacabana"),
      );
    });

    it("conceição sozinha acha a Lagoa da Conceição, a primeira das três com esse nome no catálogo", () => {
      expect(entender("um passeio na conceição", comO(FLORIANOPOLIS))?.programaId).toBe(
        programaDe(FLORIANOPOLIS, "Lagoa da Conceição"),
      );
    });

    it("a ideia genérica é achada pela palavra fraca quando nenhum lugar do destino tem a palavra", () => {
      const leituraNaPiscina = IDEIAS_GENERICAS.find((ideia) => ideia.titulo === "Tarde de leitura na rede ou na piscina")?.id;
      expect(entender("uma piscina", { ...CONTEXTO, programas: IDEIAS_GENERICAS })?.programaId).toBe(leituraNaPiscina);
      expect(entender("uma piscina", comO(RIO_DE_JANEIRO))?.programaId).toBe(leituraNaPiscina);
    });

    it("a ideia genérica ainda é achada pela palavra que é só dela", () => {
      const piquenique = IDEIAS_GENERICAS.find((ideia) => ideia.titulo === "Piquenique no parque")?.id;
      expect(entender("um piquenique no sábado", comO(RIO_DE_JANEIRO))?.programaId).toBe(piquenique);
    });
  });

  it("sem nenhuma palavra conhecida, não adivinha", () => {
    expect(entender("quero voar de asa delta")).toBeNull();
    expect(entender("")).toBeNull();
  });
});

describe("normalizar", () => {
  it("tira acento, pontuação e maiúsculas", () => {
    expect(normalizar("  Pôr-do-Sol, à NOITE!  ")).toBe("por do sol a noite");
  });
});

describe("são um fim de semana", () => {
  it("só um sábado e o domingo logo depois, nessa ordem", () => {
    expect(saoUmFimDeSemana(["2026-12-26", "2026-12-27"])).toBe(true);
    expect(saoUmFimDeSemana(["2026-12-27", "2026-12-26"])).toBe(false); // domingo antes do sábado
    expect(saoUmFimDeSemana(["2026-12-27", "2026-12-28"])).toBe(false); // domingo e segunda
    expect(saoUmFimDeSemana(["2026-12-26", "2026-12-27", "2026-12-28"])).toBe(false); // até segunda
    expect(saoUmFimDeSemana(["2026-12-26", "2027-01-02"])).toBe(false); // dois sábados
    expect(saoUmFimDeSemana(["2026-12-26"])).toBe(false);
  });
});

describe("falaDeChuva", () => {
  it("entende as formas do verbo e as palavras da chuva", () => {
    for (const frase of ["e se chover?", "caso chova amanhã", "e se chovesse", "tá chovendo", "Chuva!", "CHOVE"]) {
      expect(falaDeChuva(frase), frase).toBe(true);
    }
  });

  it("não confunde palavras parecidas nem a chuva negada", () => {
    for (const frase of ["o chuveiro do hotel", "praia amanhã se não chover", "um dia sem chuva", "museu amanhã"]) {
      expect(falaDeChuva(frase), frase).toBe(false);
    }
  });
});
