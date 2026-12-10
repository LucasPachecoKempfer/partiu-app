import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { criarRepositorioLocal, type RepositorioLocal } from "@/repositorio/local/repositorio-local";

const RIO: ViagemEntrada = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
  gostos: [],
};
const OURO_PRETO: ViagemEntrada = {
  ...RIO,
  id: "5a0c1e2f-7d4b-4c8e-9f1a-6b3d2e4f5a66",
  nome_destino: "Ouro Preto",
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
let repo: RepositorioLocal;

function abrir() {
  return criarRepositorioLocal({ fabrica, agora: () => relogio });
}

beforeEach(() => {
  fabrica = new IDBFactory(); // banco novo e vazio para cada teste
  relogio = new Date("2026-12-10T12:00:00Z");
  repo = abrir();
});

describe("viagens no navegador", () => {
  it("começa sem viagem", async () => {
    expect(await repo.viagemAtiva()).toBeNull();
    expect(await repo.listarViagens()).toEqual([]);
  });

  it("a primeira viagem já nasce ativa; a segunda espera ser ativada", async () => {
    await repo.salvarViagem(RIO);
    const segunda = await repo.salvarViagem(OURO_PRETO);
    expect(segunda.ativa).toBe(false);
    expect((await repo.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");

    await repo.ativarViagem(OURO_PRETO.id);
    expect((await repo.viagemAtiva())?.nome_destino).toBe("Ouro Preto");
    const ativas = (await repo.listarViagens()).filter((v) => v.ativa);
    expect(ativas).toHaveLength(1);
  });

  it("atualizar mantém criado_em e troca atualizado_em", async () => {
    const criada = await repo.salvarViagem(RIO);
    relogio = new Date("2026-12-11T09:00:00Z");
    const editada = await repo.salvarViagem({ ...RIO, ritmo: 3 });
    expect(editada.criado_em).toBe(criada.criado_em);
    expect(editada.atualizado_em).toBe("2026-12-11T09:00:00.000Z");
    expect(editada.ritmo).toBe(3);
  });

  it("recusa viagem inválida sem gravar nada", async () => {
    await expect(repo.salvarViagem({ ...RIO, data_fim: "2026-12-01" })).rejects.toThrow();
    expect(await repo.listarViagens()).toEqual([]);
  });

  it("recusa ativar viagem que não existe", async () => {
    await expect(repo.ativarViagem(OURO_PRETO.id)).rejects.toThrow("Viagem não encontrada");
  });
});

describe("atividades no navegador", () => {
  beforeEach(async () => {
    await repo.salvarViagem(RIO);
  });

  it("salva e lista", async () => {
    const a = atividade();
    const salva = await repo.salvarAtividade(a);
    expect(salva).toMatchObject({ ...a, feita_em: null, apagado_em: null });
    expect(await repo.listarAtividades(RIO.id)).toEqual([salva]);
  });

  it("marca feita_em ao fazer e limpa ao desmarcar", async () => {
    const a = atividade();
    await repo.salvarAtividade(a);

    relogio = new Date("2026-12-22T18:00:00Z");
    const feita = await repo.salvarAtividade({ ...a, estado: "feita" });
    expect(feita.feita_em).toBe("2026-12-22T18:00:00.000Z");

    relogio = new Date("2026-12-22T19:00:00Z");
    const deNovo = await repo.salvarAtividade({ ...a, estado: "feita", titulo: "Almoço na Urca" });
    expect(deNovo.feita_em).toBe("2026-12-22T18:00:00.000Z"); // editar não muda quando foi feita

    const desmarcada = await repo.salvarAtividade({ ...a, estado: "planejada" });
    expect(desmarcada.feita_em).toBeNull();
  });

  it("apagar esconde da lista e Desfazer traz de volta", async () => {
    const a = atividade();
    await repo.salvarAtividade(a);
    await repo.apagarAtividade(a.id);
    expect(await repo.listarAtividades(RIO.id)).toEqual([]);

    await repo.desfazerApagar(a.id);
    expect((await repo.listarAtividades(RIO.id)).map((x) => x.id)).toEqual([a.id]);
  });

  it("recusa atividade de viagem que não existe", async () => {
    await expect(repo.salvarAtividade(atividade({ viagem_id: OURO_PRETO.id }))).rejects.toThrow(
      "Viagem não encontrada",
    );
  });

  it("recusa data fora da viagem", async () => {
    await expect(repo.salvarAtividade(atividade({ data: "2027-02-01" }))).rejects.toThrow(
      "dentro da viagem",
    );
    expect(await repo.listarAtividades(RIO.id)).toEqual([]);
  });

  it("recusa campo a mais (mesmo esquema do servidor)", async () => {
    const forjada = { ...atividade(), dono_id: crypto.randomUUID() } as AtividadeEntrada;
    await expect(repo.salvarAtividade(forjada)).rejects.toThrow();
  });

  it("encurtar a viagem manda o que ficou fora para Se der tempo", async () => {
    const dentro = atividade({ data: "2026-12-20", turno: "manha" });
    const fora = atividade({ data: "2027-01-02", turno: "noite" });
    await repo.salvarAtividade(dentro);
    await repo.salvarAtividade(fora);
    await repo.bloquearTurno({
      id: crypto.randomUUID(),
      viagem_id: RIO.id,
      data: "2027-01-03",
      turno: "tarde",
    });

    await repo.salvarViagem({ ...RIO, data_fim: "2026-12-31" });

    const lista = await repo.listarAtividades(RIO.id);
    expect(lista.find((a) => a.id === dentro.id)).toMatchObject({ data: "2026-12-20", turno: "manha" });
    expect(lista.find((a) => a.id === fora.id)).toMatchObject({
      data: null,
      turno: null,
      turno_preferido: "noite",
    });
    expect(await repo.listarBloqueados(RIO.id)).toEqual([]);
  });
});

describe("turnos bloqueados no navegador", () => {
  beforeEach(async () => {
    await repo.salvarViagem(RIO);
  });

  it("bloqueia, lista e desbloqueia", async () => {
    const ceia = {
      id: crypto.randomUUID(),
      viagem_id: RIO.id,
      data: "2026-12-24",
      turno: "noite" as const,
      motivo: "Preparativos da ceia",
    };
    await repo.bloquearTurno(ceia);
    expect(await repo.listarBloqueados(RIO.id)).toEqual([ceia]);

    await repo.desbloquearTurno(ceia.id);
    expect(await repo.listarBloqueados(RIO.id)).toEqual([]);
  });

  it("bloquear de novo o mesmo turno só troca o motivo", async () => {
    const base = { viagem_id: RIO.id, data: "2026-12-24", turno: "noite" as const };
    const primeiro = await repo.bloquearTurno({ ...base, id: crypto.randomUUID(), motivo: "Ceia" });
    await repo.bloquearTurno({ ...base, id: crypto.randomUUID(), motivo: "Ceia em família" });
    expect(await repo.listarBloqueados(RIO.id)).toEqual([
      { ...base, id: primeiro.id, motivo: "Ceia em família" },
    ]);
  });
});

describe("pronto quando: fecha o navegador e volta com tudo lá", () => {
  it("planeja 16 dias, fecha, abre de novo e está tudo salvo", async () => {
    await repo.salvarViagem(RIO);
    const dias = Array.from({ length: 16 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 11, 19 + i));
      return d.toISOString().slice(0, 10);
    });
    for (const data of dias) {
      await repo.salvarAtividade(atividade({ data, turno: "manha", titulo: `Passeio do dia ${data}` }));
    }
    repo.fechar();

    const reaberto = abrir();
    expect((await reaberto.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");
    const atividades = await reaberto.listarAtividades(RIO.id);
    expect(atividades).toHaveLength(16);
    expect(new Set(atividades.map((a) => a.data))).toEqual(new Set(dias));
  });
});
