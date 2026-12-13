import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { diasEntre } from "@/dominio/datas";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { NOME_DO_BANCO } from "@/repositorio/local/banco";
import { criarRepositorioLocal, type RepositorioLocal } from "@/repositorio/local/repositorio-local";
import { contratoDoRepositorio } from "../apoio/contrato-do-repositorio";

describe("repositório do navegador: o que todo repositório faz", () => {
  // Um banco novo e vazio para cada teste.
  contratoDoRepositorio(async () => criarRepositorioLocal({ fabrica: new IDBFactory() }));
});

/** O que só o navegador tem: o relógio controlado nos testes, o banco da versão 1 e fechar e abrir de novo. */
describe("só no navegador", () => {
  const RIO: ViagemEntrada = {
    id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
    nome_destino: "Rio de Janeiro",
    fuso: "America/Sao_Paulo",
    data_inicio: "2026-12-19",
    data_fim: "2027-01-03",
    ritmo: 2,
    gostos: [],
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

  let fabrica: IDBFactory;
  let relogio: Date;
  let repositorio: RepositorioLocal;

  function abrir() {
    return criarRepositorioLocal({ fabrica, agora: () => relogio });
  }

  beforeEach(() => {
    fabrica = new IDBFactory(); // banco novo e vazio para cada teste
    relogio = new Date("2026-12-10T12:00:00Z");
    repositorio = abrir();
  });

  describe("hora de cada mudança, pelo relógio", () => {
    it("atualizar mantém criado_em e troca atualizado_em", async () => {
      const criada = await repositorio.salvarViagem(RIO);
      relogio = new Date("2026-12-11T09:00:00Z");
      const editada = await repositorio.salvarViagem({ ...RIO, ritmo: 3 });
      expect(editada.criado_em).toBe(criada.criado_em);
      expect(editada.atualizado_em).toBe("2026-12-11T09:00:00.000Z");
      expect(editada.ritmo).toBe(3);
    });

    it("feita_em é a hora em que foi marcada como feita", async () => {
      await repositorio.salvarViagem(RIO);
      const almoco = atividade();
      await repositorio.salvarAtividade(almoco);

      relogio = new Date("2026-12-22T18:00:00Z");
      const feita = await repositorio.salvarAtividade({ ...almoco, estado: "feita" });
      expect(feita.feita_em).toBe("2026-12-22T18:00:00.000Z");

      relogio = new Date("2026-12-22T19:00:00Z");
      const deNovo = await repositorio.salvarAtividade({ ...almoco, estado: "feita", titulo: "Almoço na Urca" });
      expect(deNovo.feita_em).toBe("2026-12-22T18:00:00.000Z"); // editar não muda quando foi feita

      const desmarcada = await repositorio.salvarAtividade({ ...almoco, estado: "planejada" });
      expect(desmarcada.feita_em).toBeNull();
    });
  });

  it("esvaziar apaga o plano inteiro (depois que ele subiu para a conta)", async () => {
    const ceia = { id: crypto.randomUUID(), viagem_id: RIO.id, data: "2026-12-24", turno: "noite" as const };
    await repositorio.salvarViagem(RIO, [ceia]);
    await repositorio.salvarAtividade(atividade());

    await repositorio.esvaziar();

    expect(await repositorio.listarViagens()).toEqual([]);
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([]);
  });

  describe("banco salvo pela versão 1 do Partiu", () => {
    /** Monta o banco como a versão 1 deixava: as três tabelas e os gostos guardados pelo rótulo. */
    function bancoDaVersao1(viagem: Record<string, unknown>): Promise<void> {
      return new Promise((resolver, falhar) => {
        const pedido = fabrica.open(NOME_DO_BANCO, 1);
        pedido.onupgradeneeded = () => {
          const banco = pedido.result;
          const viagens = banco.createObjectStore("viagens", { keyPath: "id" });
          banco.createObjectStore("atividades", { keyPath: "id" }).createIndex("por_viagem", "viagem_id");
          const bloqueados = banco.createObjectStore("turnos_bloqueados", { keyPath: "id" });
          bloqueados.createIndex("por_viagem", "viagem_id");
          bloqueados.createIndex("turno_unico", ["viagem_id", "data", "turno"], { unique: true });
          viagens.put(viagem);
        };
        pedido.onsuccess = () => {
          pedido.result.close();
          resolver();
        };
        pedido.onerror = () => falhar(pedido.error);
      });
    }

    const salvaNaVersao1 = {
      ...RIO,
      gostos: ["Comer bem", "Praia", "Pescaria"],
      ativa: true,
      criado_em: "2026-12-01T12:00:00.000Z",
      atualizado_em: "2026-12-01T12:00:00.000Z",
    };

    it("troca os rótulos dos gostos pelas chaves, e descarta o que não era opção da tela", async () => {
      await bancoDaVersao1(salvaNaVersao1);
      expect((await repositorio.viagemAtiva())?.gostos).toEqual(["comer_bem", "praia"]);
    });

    it("a viagem migrada passa pelo esquema e salva de novo", async () => {
      await bancoDaVersao1(salvaNaVersao1);
      const viagem = await repositorio.viagemAtiva();
      if (!viagem) throw new Error("A viagem da versão 1 sumiu.");
      const { ativa, criado_em, atualizado_em, ...entrada } = viagem;
      await expect(repositorio.salvarViagem({ ...entrada, ritmo: 3 })).resolves.toMatchObject({ ritmo: 3 });
    });
  });

  describe("pronto quando: fecha o navegador e volta com tudo lá", () => {
    it("planeja 16 dias, fecha, abre de novo e está tudo salvo", async () => {
      await repositorio.salvarViagem(RIO);
      const dias = diasEntre(RIO.data_inicio, RIO.data_fim);
      expect(dias).toHaveLength(16);
      for (const data of dias) {
        await repositorio.salvarAtividade(atividade({ data, turno: "manha", titulo: `Passeio do dia ${data}` }));
      }
      repositorio.fechar();

      const reaberto = abrir();
      expect((await reaberto.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");
      const atividades = await reaberto.listarAtividades(RIO.id);
      expect(atividades).toHaveLength(16);
      expect(new Set(atividades.map((salva) => salva.data))).toEqual(new Set(dias));
    });
  });
});
