/**
 * O caminho do navegador até as ações de servidor, com ações de mentira no lugar das de verdade.
 * As ações em si (e o banco) são testadas em testes/seguranca.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { gravarFerias, rascunhoInicial } from "@/app/ferias/dados-ferias";
import { ErroAoAbrir, SessaoAcabou } from "@/repositorio/erros";
import type { AcoesDoPlano } from "@/repositorio/remoto/acoes-do-plano";
import { criarRepositorioRemoto, irParaEntrar } from "@/repositorio/remoto/repositorio-remoto";
import type { Atividade, PlanoAtivo, Viagem } from "@/repositorio/tipos";

const RIO: Viagem = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
  gostos: [],
  ativa: true,
  criado_em: "2026-12-13T12:00:00+00:00",
  atualizado_em: "2026-12-13T12:00:00+00:00",
};

const ALMOCO: AtividadeEntrada = {
  id: "5a0c1e2f-7d4b-4c8e-9f1a-6b3d2e4f5a66",
  viagem_id: RIO.id,
  titulo: "Almoço no Bar Urca",
  data: "2026-12-22",
  turno: "tarde",
  duracao: "rapidinho",
  prioridade: "normal",
  ao_ar_livre: false,
  data_fixa: false,
  ordem: 0,
  estado: "planejada",
};

/** Cada teste troca só as ações que usa; chamar qualquer outra é um erro do teste. */
function acoes(usadas: Partial<AcoesDoPlano>): AcoesDoPlano {
  const naoUsada = async () => {
    throw new Error("Ação que este teste não esperava.");
  };
  return {
    lerPlanoAtivo: naoUsada,
    lerViagemAtivaComBloqueados: naoUsada,
    lerViagemAtiva: naoUsada,
    lerViagens: naoUsada,
    lerAtividades: naoUsada,
    lerBloqueados: naoUsada,
    salvarViagem: naoUsada,
    ativarViagem: naoUsada,
    salvarAtividades: naoUsada,
    apagarAtividades: naoUsada,
    desfazerApagar: naoUsada,
    marcarFicouParaTras: naoUsada,
    bloquearTurno: naoUsada,
    desbloquearTurno: naoUsada,
    ...usadas,
  };
}

describe("repositório com conta (chama as ações de servidor)", () => {
  describe("leituras", () => {
    it("devolve o que a ação leu", async () => {
      const plano: PlanoAtivo = { viagem: RIO, atividades: [], bloqueados: [] };
      const repositorio = criarRepositorioRemoto(acoes({ lerPlanoAtivo: async () => ({ ok: true, dados: plano }) }));
      await expect(repositorio.planoAtivo()).resolves.toEqual(plano);
    });

    it("leitura recusada pelo servidor vira o erro ao abrir com o motivo servidor", async () => {
      const repositorio = criarRepositorioRemoto(
        acoes({ lerPlanoAtivo: async () => ({ ok: false, erro: "Muitas tentativas. Espere um pouco." }) }),
      );
      const erro = await repositorio.planoAtivo().catch((falha: unknown) => falha);
      expect(erro).toBeInstanceOf(ErroAoAbrir);
      expect(erro).toMatchObject({ motivo: "servidor", message: "Muitas tentativas. Espere um pouco." });
    });

    it("sem resposta do servidor (sem internet), também é o motivo servidor, e guarda a causa", async () => {
      const semInternet = new TypeError("Failed to fetch");
      const repositorio = criarRepositorioRemoto(
        acoes({
          lerViagemAtiva: async () => {
            throw semInternet;
          },
        }),
      );
      const erro = await repositorio.viagemAtiva().catch((falha: unknown) => falha);
      expect(erro).toMatchObject({ motivo: "servidor", cause: semInternet });
    });
  });

  describe("antes de ler (levar o plano do navegador)", () => {
    it("a leitura só vai ao servidor depois que o passo anterior termina", async () => {
      const ordem: string[] = [];
      const repositorio = criarRepositorioRemoto(
        acoes({
          lerPlanoAtivo: async () => {
            ordem.push("leu");
            return { ok: true, dados: null };
          },
        }),
        async () => {
          await Promise.resolve();
          ordem.push("levou o plano");
        },
      );
      await repositorio.planoAtivo();
      expect(ordem).toEqual(["levou o plano", "leu"]);
    });

    it("as gravações não esperam: só a abertura da tela precisa do plano que subiu", async () => {
      let passoAnterior = 0;
      const repositorio = criarRepositorioRemoto(
        acoes({ ativarViagem: async () => ({ ok: true, dados: undefined }) }),
        async () => {
          passoAnterior++;
        },
      );
      await repositorio.ativarViagem(RIO.id);
      expect(passoAnterior).toBe(0);
    });
  });

  describe("gravações", () => {
    it("manda a viagem e os turnos ocupados juntos, numa ação só", async () => {
      let recebido: unknown;
      const repositorio = criarRepositorioRemoto(
        acoes({
          salvarViagem: async (entrada) => {
            recebido = entrada;
            return { ok: true, dados: RIO };
          },
        }),
      );
      const ceia: TurnoBloqueadoEntrada = {
        id: "0b5c7e5e-8a52-4d4f-a2a2-1f4a2c3b4d5e",
        viagem_id: RIO.id,
        data: "2026-12-24",
        turno: "noite",
      };
      await expect(repositorio.salvarViagem(RIO, [ceia])).resolves.toEqual(RIO);
      expect(recebido).toEqual({ viagem: RIO, bloqueios: [ceia] });
    });

    it("salvar uma atividade manda uma lista de uma e devolve a salva", async () => {
      const salva: Atividade = {
        ...ALMOCO,
        feita_em: null,
        criado_em: RIO.criado_em,
        atualizado_em: RIO.criado_em,
        apagado_em: null,
      };
      let recebido: unknown;
      const repositorio = criarRepositorioRemoto(
        acoes({
          salvarAtividades: async (lista) => {
            recebido = lista;
            return { ok: true, dados: [salva] };
          },
        }),
      );
      await expect(repositorio.salvarAtividade(ALMOCO)).resolves.toEqual(salva);
      expect(recebido).toEqual([ALMOCO]);
    });

    it("gravação recusada vira um erro com a mensagem do servidor, sem a tela de erro ao abrir", async () => {
      const repositorio = criarRepositorioRemoto(
        acoes({ salvarAtividades: async () => ({ ok: false, erro: "Dados inválidos." }) }),
      );
      const erro = await repositorio.salvarAtividade(ALMOCO).catch((falha: unknown) => falha);
      expect(erro).toBeInstanceOf(Error);
      expect(erro).not.toBeInstanceOf(ErroAoAbrir);
      expect(erro).toMatchObject({ message: "Dados inválidos." });
    });
  });

  describe("quando a sessão acabou", () => {
    const SEM_SESSAO = { ok: false as const, erro: "Sua sessão terminou. Entre de novo.", motivo: "sem_sessao" as const };

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("numa leitura, leva para Entrar com o aviso de que a sessão terminou, e a tela não abre como se tivesse lido", async () => {
      const levarParaEntrar = vi.fn();
      const repositorio = criarRepositorioRemoto(
        acoes({ lerPlanoAtivo: async () => SEM_SESSAO }),
        async () => {},
        levarParaEntrar,
      );
      await expect(repositorio.planoAtivo()).rejects.toBeInstanceOf(ErroAoAbrir);
      expect(levarParaEntrar).toHaveBeenCalledExactlyOnceWith("sessao-acabou");
    });

    it("numa gravação, leva para Entrar avisando que a mudança não entrou, e a gravação falha", async () => {
      const levarParaEntrar = vi.fn();
      const repositorio = criarRepositorioRemoto(
        acoes({ salvarAtividades: async () => SEM_SESSAO }),
        async () => {},
        levarParaEntrar,
      );
      await expect(repositorio.salvarAtividade(ALMOCO)).rejects.toThrow("Sua sessão terminou");
      expect(levarParaEntrar).toHaveBeenCalledExactlyOnceWith("mudanca-nao-entrou");
    });

    it("no Ficou para trás das 4h, que grava sem ninguém tocar, o aviso é só que a sessão terminou", async () => {
      const levarParaEntrar = vi.fn();
      const repositorio = criarRepositorioRemoto(
        acoes({ marcarFicouParaTras: async () => SEM_SESSAO }),
        async () => {},
        levarParaEntrar,
      );
      await expect(repositorio.marcarComoFicouParaTras(["almoco"])).rejects.toBeInstanceOf(SessaoAcabou);
      expect(levarParaEntrar).toHaveBeenCalledExactlyOnceWith("sessao-acabou");
    });

    it("as gravações das férias e do rascunho falham com SessaoAcabou, para a tela Férias dizer o que não entrou", async () => {
      const repositorio = criarRepositorioRemoto(
        acoes({ salvarViagem: async () => SEM_SESSAO, salvarAtividades: async () => SEM_SESSAO }),
        async () => {},
        () => {},
      );
      await expect(repositorio.salvarViagem(RIO)).rejects.toBeInstanceOf(SessaoAcabou);
      await expect(repositorio.salvarAtividades([ALMOCO])).rejects.toBeInstanceOf(SessaoAcabou);
    });

    // A tela Férias troca o aviso de sempre por um que diz o que não entrou. No navegador, vale a
    // última navegação: o aviso dela precisa sair depois do aviso do repositório.
    it("no Salvar da tela Férias, o aviso que diz o que não entrou sai depois do de sempre", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const navegacoes: string[] = [];
      const repositorio = criarRepositorioRemoto(
        acoes({ salvarViagem: async () => ({ ok: true, dados: RIO }), salvarAtividades: async () => SEM_SESSAO }),
        async () => {},
        (aviso) => navegacoes.push(aviso),
      );
      await gravarFerias(repositorio, rascunhoInicial(RIO), [], [ALMOCO], {
        feriasJaSalvas: false,
        aoPerderASessao: (aviso) => navegacoes.push(aviso),
      });
      expect(navegacoes).toEqual(["mudanca-nao-entrou", "rascunho-nao-entrou"]);
    });

    it("outras recusas não levam para Entrar", async () => {
      let levouParaEntrar = 0;
      const repositorio = criarRepositorioRemoto(
        acoes({ salvarAtividades: async () => ({ ok: false, erro: "Muitas tentativas. Espere um pouco e tente de novo." }) }),
        async () => {},
        () => levouParaEntrar++,
      );
      const erro = await repositorio.salvarAtividade(ALMOCO).catch((falha: unknown) => falha);
      expect(erro).toBeInstanceOf(Error);
      expect(erro).not.toBeInstanceOf(SessaoAcabou);
      expect(levouParaEntrar).toBe(0);
    });
  });
});

describe("ir para Entrar", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("leva o aviso de que a sessão terminou, ou o que diz o que não entrou", () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });
    irParaEntrar();
    irParaEntrar("ferias-nao-entraram");
    expect(assign.mock.calls).toEqual([["/entrar?aviso=sessao-acabou"], ["/entrar?aviso=ferias-nao-entraram"]]);
  });
});
