/**
 * Levar o plano sem conta para a conta, do lado do navegador (src/repositorio/migracao/levar-plano.ts):
 * o IndexedDB é o de mentira (fake-indexeddb), e a ação de servidor é trocada por uma que grava o
 * que recebeu. O lado do banco está em testes/seguranca/levar-plano.test.ts.
 */
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { planoDoNavegador, type PlanoDoNavegador } from "@/esquemas/plano-do-navegador";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { ErroAoAbrir } from "@/repositorio/erros";
import { criarRepositorioLocal, type RepositorioLocal } from "@/repositorio/local/repositorio-local";
import { levarPlanoDoNavegador, type DependenciasDaMigracao } from "@/repositorio/migracao/levar-plano";
import type { Viagem } from "@/repositorio/tipos";
import type { PlanoLevado } from "@/servidor/acoes/migracao";
import type { Resultado } from "@/servidor/acoes/protegida";

const RIO: ViagemEntrada = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  // O destino do catálogo vai junto para a conta.
  destino_id: RIO_DE_JANEIRO.id,
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
  gostos: ["praia"],
};
const OURO_PRETO: ViagemEntrada = {
  ...RIO,
  id: "5a0c1e2f-7d4b-4c8e-9f1a-6b3d2e4f5a66",
  destino_id: null,
  nome_destino: "Ouro Preto",
};

const SALVADOR_NA_CONTA: Viagem = {
  ...RIO,
  id: "0b5c7e5e-8a52-4d4f-a2a2-1f4a2c3b4d5e",
  destino_id: null,
  nome_destino: "Salvador",
  ativa: true,
  criado_em: "2026-12-01T12:00:00+00:00",
  atualizado_em: "2026-12-01T12:00:00+00:00",
};

function atividade(campos: Partial<AtividadeEntrada> = {}): AtividadeEntrada {
  return {
    id: crypto.randomUUID(),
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
    ...campos,
  };
}

describe("levar o plano do navegador para a conta", () => {
  let local: RepositorioLocal;
  /** Cada parte que chegou ao servidor, em ordem. */
  let enviadas: PlanoDoNavegador[];
  let enviado: PlanoDoNavegador | null;
  let resposta: Resultado<PlanoLevado>;
  let dependencias: DependenciasDaMigracao;

  beforeEach(() => {
    local = criarRepositorioLocal({ fabrica: new IDBFactory() });
    enviadas = [];
    enviado = null;
    resposta = { ok: true, dados: { viagemAtivaDaConta: null } };
    dependencias = {
      local,
      levarParaConta: async (plano) => {
        enviadas.push(plano);
        enviado = plano;
        return resposta;
      },
      perguntarSeLeva: vi.fn(async () => true),
      perguntarQualPlano: vi.fn(async () => SALVADOR_NA_CONTA.id),
      ativarNaConta: vi.fn(async () => {}),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sem plano no navegador, não chama o servidor", async () => {
    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("sem_plano_no_navegador");
    expect(enviado).toBeNull();
  });

  it.each([
    ["SecurityError", new DOMException("bloqueado", "SecurityError")],
    ["InvalidStateError", new DOMException("bloqueado", "InvalidStateError")],
    ["sem IndexedDB nenhum", new ErroAoAbrir("armazenamento_bloqueado", "sem banco")],
  ])("sem armazenamento (janela anônima, %s), não há plano para levar", async (_caso, erro) => {
    vi.spyOn(local, "listarViagens").mockRejectedValue(erro);
    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("sem_plano_no_navegador");
    expect(enviado).toBeNull();
  });

  // Os erros que o repositório local lança de verdade: o tempo esgotado vira ErroAoAbrir("outra_aba")
  // (src/repositorio/local/banco.ts), e o plano salvo por uma versão mais nova vem como VersionError.
  it.each([
    ["outra aba segurando o banco", new ErroAoAbrir("outra_aba", "O plano salvo não respondeu a tempo.")],
    ["plano salvo por uma versão mais nova", new DOMException("versão", "VersionError")],
    ["um erro desconhecido", new Error("dados estragados")],
  ])("quando a leitura falha (%s), registra e avisa que não deu para ler, em vez de dizer que não há plano", async (_caso, erro) => {
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(local, "listarViagens").mockRejectedValue(erro);
    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("nao_deu_para_ler");
    expect(registro).toHaveBeenCalledWith("Não deu para ler o plano deste navegador", erro);
    expect(dependencias.perguntarSeLeva).not.toHaveBeenCalled();
  });

  it("pergunta antes, com as viagens do navegador, a ativa primeiro", async () => {
    await local.salvarViagem(RIO);
    await local.salvarViagem(OURO_PRETO);
    await local.ativarViagem(OURO_PRETO.id);

    await levarPlanoDoNavegador(dependencias);
    expect(dependencias.perguntarSeLeva).toHaveBeenCalledWith([
      expect.objectContaining({ id: OURO_PRETO.id }),
      expect.objectContaining({ id: RIO.id }),
    ]);
  });

  it("com \"Agora não\", não manda nada e o plano fica neste navegador", async () => {
    await local.salvarViagem(RIO);
    dependencias.perguntarSeLeva = async () => false;

    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("ficou_no_navegador");
    expect(enviadas).toEqual([]);
    expect(await local.listarViagens()).toHaveLength(1);
  });

  it("um plano pequeno vai numa chamada só, com as mesmas ids, sem as atividades apagadas", async () => {
    const almoco = atividade();
    const apagada = atividade({ titulo: "Apagada" });
    const ceia = { id: crypto.randomUUID(), viagem_id: RIO.id, data: "2026-12-24", turno: "noite" as const };
    await local.salvarViagem(RIO, [ceia]);
    await local.salvarAtividades([almoco, apagada]);
    await local.apagarAtividades([apagada.id]);

    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("levado");

    expect(enviado).toHaveLength(1);
    expect(enviado?.[0].viagem).toEqual(RIO);
    expect(enviado?.[0].atividades.map((enviada) => enviada.id)).toEqual([almoco.id]);
    expect(enviado?.[0].bloqueios).toEqual([{ ...ceia, motivo: null }]);
    // O que sobe passa pelo mesmo esquema que o servidor confere.
    expect(() => planoDoNavegador.parse(enviado)).not.toThrow();
  });

  it("a viagem ativa vai primeiro, para virar a ativa numa conta sem viagem", async () => {
    await local.salvarViagem(RIO);
    await local.salvarViagem(OURO_PRETO);
    await local.ativarViagem(OURO_PRETO.id);

    await levarPlanoDoNavegador(dependencias);
    expect(enviado?.map((item) => item.viagem.nome_destino)).toEqual(["Ouro Preto", "Rio de Janeiro"]);
  });

  it("com a confirmação, apaga a cópia do navegador", async () => {
    await local.salvarViagem(RIO);
    await levarPlanoDoNavegador(dependencias);
    expect(await local.listarViagens()).toEqual([]);
  });

  it("se o servidor recusar, guarda tudo no navegador para tentar de novo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await local.salvarViagem(RIO);
    resposta = { ok: false, erro: "Muitas tentativas. Espere um pouco." };

    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("falhou");
    expect(await local.listarViagens()).toHaveLength(1);
  });

  describe("um plano maior que o teto de cada pedido", () => {
    const atividades = Array.from({ length: 30 }, (_vazio, posicao) => atividade({ titulo: `Passeio ${posicao}` }));

    beforeEach(async () => {
      await local.salvarViagem(RIO);
      await local.salvarAtividades(atividades);
      dependencias.tamanhoMaximoDaParte = 4_000;
    });

    it("vai em partes, e todas as atividades chegam", async () => {
      await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("levado");
      expect(enviadas.length).toBeGreaterThan(1);
      const chegaram = enviadas.flatMap((parte) => parte.flatMap((item) => item.atividades.map((enviada) => enviada.id)));
      expect(chegaram.sort()).toEqual(atividades.map((criada) => criada.id).sort());
      expect(await local.listarViagens()).toEqual([]);
    });

    it("se uma parte falhar, guarda tudo no navegador para tentar de novo", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      dependencias.levarParaConta = async (plano) => {
        enviadas.push(plano);
        return enviadas.length === 1 ? resposta : { ok: false, erro: "Não deu para salvar." };
      };

      await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("falhou");
      expect(await local.listarAtividades(RIO.id)).toHaveLength(atividades.length);
    });

    it("a viagem ativa da conta vem da primeira parte, de antes do plano chegar", async () => {
      dependencias.levarParaConta = async (plano) => {
        enviadas.push(plano);
        // Depois da primeira parte, o servidor já não acharia a viagem de antes.
        return { ok: true, dados: { viagemAtivaDaConta: enviadas.length === 1 ? SALVADOR_NA_CONTA : null } };
      };

      await levarPlanoDoNavegador(dependencias);
      expect(dependencias.perguntarQualPlano).toHaveBeenCalled();
    });
  });

  it("se a chamada nem chegar ao servidor (sem internet), também guarda tudo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await local.salvarViagem(RIO);
    dependencias.levarParaConta = async () => {
      throw new TypeError("Failed to fetch");
    };

    await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("falhou");
    expect(await local.listarViagens()).toHaveLength(1);
  });

  it("sem outra viagem ativa na conta, não pergunta nada", async () => {
    await local.salvarViagem(RIO);
    await levarPlanoDoNavegador(dependencias);
    expect(dependencias.perguntarQualPlano).not.toHaveBeenCalled();
  });

  describe("com outra viagem ativa na conta", () => {
    beforeEach(async () => {
      await local.salvarViagem(RIO);
      resposta = { ok: true, dados: { viagemAtivaDaConta: SALVADOR_NA_CONTA } };
    });

    it("pergunta qual ver, com a viagem do navegador e a da conta", async () => {
      await levarPlanoDoNavegador(dependencias);
      expect(dependencias.perguntarQualPlano).toHaveBeenCalledWith({
        doNavegador: expect.objectContaining({ id: RIO.id }),
        daConta: SALVADOR_NA_CONTA,
      });
    });

    it("escolher a do navegador ativa ela na conta", async () => {
      dependencias.perguntarQualPlano = async () => RIO.id;
      await levarPlanoDoNavegador(dependencias);
      expect(dependencias.ativarNaConta).toHaveBeenCalledWith(RIO.id);
    });

    it("se ativar a escolhida falhar, o plano subiu do mesmo jeito", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      dependencias.perguntarQualPlano = async () => RIO.id;
      dependencias.ativarNaConta = async () => {
        throw new Error("Não encontrado.");
      };
      await expect(levarPlanoDoNavegador(dependencias)).resolves.toBe("levado");
    });

    it("escolher a da conta deixa tudo como estava", async () => {
      await levarPlanoDoNavegador(dependencias);
      expect(dependencias.ativarNaConta).not.toHaveBeenCalled();
    });
  });
});

describe("esquema do plano que sobe do navegador", () => {
  const umaViagem = { viagem: RIO, atividades: [atividade()], bloqueios: [] };

  it("aceita o plano como o navegador manda", () => {
    expect(planoDoNavegador.safeParse([umaViagem]).success).toBe(true);
  });

  it("recusa atividade de outra viagem dentro desta", () => {
    const misturada = { ...umaViagem, atividades: [atividade({ viagem_id: OURO_PRETO.id })] };
    expect(planoDoNavegador.safeParse([misturada]).success).toBe(false);
  });

  it("recusa dono forjado e plano vazio", () => {
    expect(planoDoNavegador.safeParse([{ ...umaViagem, dono_id: SALVADOR_NA_CONTA.id }]).success).toBe(false);
    expect(planoDoNavegador.safeParse([{ ...umaViagem, viagem: { ...RIO, ativa: true } }]).success).toBe(false);
    expect(planoDoNavegador.safeParse([]).success).toBe(false);
  });
});
