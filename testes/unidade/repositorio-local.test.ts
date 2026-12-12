import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { diasEntre } from "@/dominio/datas";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { NOME_DO_BANCO } from "@/repositorio/local/banco";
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
let repositorio: RepositorioLocal;

function abrir() {
  return criarRepositorioLocal({ fabrica, agora: () => relogio });
}

beforeEach(() => {
  fabrica = new IDBFactory(); // banco novo e vazio para cada teste
  relogio = new Date("2026-12-10T12:00:00Z");
  repositorio = abrir();
});

describe("viagens no navegador", () => {
  it("começa sem viagem", async () => {
    expect(await repositorio.viagemAtiva()).toBeNull();
    expect(await repositorio.listarViagens()).toEqual([]);
  });

  it("a primeira viagem já nasce ativa; a segunda espera ser ativada", async () => {
    await repositorio.salvarViagem(RIO);
    const segunda = await repositorio.salvarViagem(OURO_PRETO);
    expect(segunda.ativa).toBe(false);
    expect((await repositorio.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");

    await repositorio.ativarViagem(OURO_PRETO.id);
    expect((await repositorio.viagemAtiva())?.nome_destino).toBe("Ouro Preto");
    const ativas = (await repositorio.listarViagens()).filter((viagem) => viagem.ativa);
    expect(ativas).toHaveLength(1);
  });

  it("atualizar mantém criado_em e troca atualizado_em", async () => {
    const criada = await repositorio.salvarViagem(RIO);
    relogio = new Date("2026-12-11T09:00:00Z");
    const editada = await repositorio.salvarViagem({ ...RIO, ritmo: 3 });
    expect(editada.criado_em).toBe(criada.criado_em);
    expect(editada.atualizado_em).toBe("2026-12-11T09:00:00.000Z");
    expect(editada.ritmo).toBe(3);
  });

  it("recusa viagem inválida sem gravar nada", async () => {
    await expect(repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-01" })).rejects.toThrow();
    expect(await repositorio.listarViagens()).toEqual([]);
  });

  it("recusa ativar viagem que não existe", async () => {
    await expect(repositorio.ativarViagem(OURO_PRETO.id)).rejects.toThrow("Viagem não encontrada");
  });
});

describe("atividades no navegador", () => {
  beforeEach(async () => {
    await repositorio.salvarViagem(RIO);
  });

  it("salva e lista", async () => {
    const almoco = atividade();
    const salva = await repositorio.salvarAtividade(almoco);
    expect(salva).toMatchObject({ ...almoco, feita_em: null, apagado_em: null });
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([salva]);
  });

  it("marca feita_em ao fazer e limpa ao desmarcar", async () => {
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

  it("apagar esconde da lista e Desfazer traz de volta", async () => {
    const almoco = atividade();
    await repositorio.salvarAtividade(almoco);
    await repositorio.apagarAtividades([almoco.id]);
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);

    await repositorio.desfazerApagar([almoco.id]);
    expect((await repositorio.listarAtividades(RIO.id)).map((salva) => salva.id)).toEqual([almoco.id]);
  });

  it("salva várias de uma vez (Repetir todo dia)", async () => {
    const serieId = crypto.randomUUID();
    const copias = ["2026-12-22", "2026-12-23", "2026-12-24"].map((data) => atividade({ data, serie_id: serieId }));
    const salvas = await repositorio.salvarAtividades(copias);
    expect(salvas.map((salva) => salva.data)).toEqual(["2026-12-22", "2026-12-23", "2026-12-24"]);
    expect(await repositorio.listarAtividades(RIO.id)).toHaveLength(3);
  });

  it("tudo ou nada: uma cópia fora da viagem e nenhuma é gravada", async () => {
    const copias = [atividade({ data: "2027-01-03" }), atividade({ data: "2027-01-04" })];
    await expect(repositorio.salvarAtividades(copias)).rejects.toThrow("dentro da viagem");
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);
  });

  it("apaga e traz de volta várias de uma vez", async () => {
    const copias = [atividade({ data: "2026-12-22" }), atividade({ data: "2026-12-23" })];
    await repositorio.salvarAtividades(copias);
    await repositorio.apagarAtividades(copias.map((copia) => copia.id));
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);

    await repositorio.desfazerApagar(copias.map((copia) => copia.id));
    expect(await repositorio.listarAtividades(RIO.id)).toHaveLength(2);
  });

  it("tudo ou nada: apagar com uma id que não existe não apaga nenhuma", async () => {
    const almoco = atividade();
    await repositorio.salvarAtividade(almoco);
    await expect(repositorio.apagarAtividades([almoco.id, crypto.randomUUID()])).rejects.toThrow(
      "Atividade não encontrada",
    );
    expect(await repositorio.listarAtividades(RIO.id)).toHaveLength(1);
  });

  it("recusa atividade de viagem que não existe", async () => {
    await expect(repositorio.salvarAtividade(atividade({ viagem_id: OURO_PRETO.id }))).rejects.toThrow(
      "Viagem não encontrada",
    );
  });

  it("recusa data fora da viagem", async () => {
    await expect(repositorio.salvarAtividade(atividade({ data: "2027-02-01" }))).rejects.toThrow(
      "dentro da viagem",
    );
    expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);
  });

  it("recusa campo a mais (mesmo esquema do servidor)", async () => {
    const forjada = { ...atividade(), dono_id: crypto.randomUUID() } as AtividadeEntrada;
    await expect(repositorio.salvarAtividade(forjada)).rejects.toThrow();
  });

  it("encurtar a viagem manda o que ficou fora para Se der tempo", async () => {
    const dentro = atividade({ data: "2026-12-20", turno: "manha" });
    const fora = atividade({ data: "2027-01-02", turno: "noite" });
    await repositorio.salvarAtividade(dentro);
    await repositorio.salvarAtividade(fora);
    await repositorio.bloquearTurno({
      id: crypto.randomUUID(),
      viagem_id: RIO.id,
      data: "2027-01-03",
      turno: "tarde",
    });

    await repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-31" });

    const lista = await repositorio.listarAtividades(RIO.id);
    expect(lista.find((item) => item.id === dentro.id)).toMatchObject({ data: "2026-12-20", turno: "manha" });
    expect(lista.find((item) => item.id === fora.id)).toMatchObject({
      data: null,
      turno: null,
      turno_preferido: "noite",
    });
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([]);
  });

  it("encurtar a viagem tira do plano as cópias de Repetir todo dia que ficaram fora", async () => {
    const serieId = crypto.randomUUID();
    const datas = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];
    const copias = datas.map((data) => atividade({ data, turno: "manha", serie_id: serieId }));
    await repositorio.salvarAtividades(copias);

    await repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-31" });

    const lista = await repositorio.listarAtividades(RIO.id);
    expect(lista.map((item) => item.data).sort()).toEqual(["2026-12-30", "2026-12-31"]);
    expect(lista.filter((item) => item.data === null)).toEqual([]); // nada no Se der tempo
  });
});

describe("turnos bloqueados no navegador", () => {
  beforeEach(async () => {
    await repositorio.salvarViagem(RIO);
  });

  it("bloqueia, lista e desbloqueia", async () => {
    const ceia = {
      id: crypto.randomUUID(),
      viagem_id: RIO.id,
      data: "2026-12-24",
      turno: "noite" as const,
      motivo: "Preparativos da ceia",
    };
    await repositorio.bloquearTurno(ceia);
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([ceia]);

    await repositorio.desbloquearTurno(ceia.id);
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([]);
  });

  it("bloquear de novo o mesmo turno só troca o motivo", async () => {
    const base = { viagem_id: RIO.id, data: "2026-12-24", turno: "noite" as const };
    const primeiro = await repositorio.bloquearTurno({ ...base, id: crypto.randomUUID(), motivo: "Ceia" });
    await repositorio.bloquearTurno({ ...base, id: crypto.randomUUID(), motivo: "Ceia em família" });
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([
      { ...base, id: primeiro.id, motivo: "Ceia em família" },
    ]);
  });
});

describe("salvar a viagem junto com os turnos ocupados (tela de férias)", () => {
  function turnoOcupado(data: string, turno: "manha" | "tarde" | "noite") {
    return { id: crypto.randomUUID(), viagem_id: RIO.id, data, turno };
  }

  it("a lista enviada substitui a anterior", async () => {
    const ceia = turnoOcupado("2026-12-24", "noite");
    const reveillon = turnoOcupado("2026-12-31", "noite");
    await repositorio.salvarViagem(RIO, [ceia, reveillon]);

    const almoco = turnoOcupado("2026-12-25", "tarde");
    await repositorio.salvarViagem(RIO, [reveillon, almoco]);

    const ids = (await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => bloqueio.id);
    expect(ids).toEqual([almoco.id, reveillon.id]);
  });

  it("sem a lista, os turnos ocupados ficam como estão", async () => {
    const ceia = turnoOcupado("2026-12-24", "noite");
    await repositorio.salvarViagem(RIO, [ceia]);
    await repositorio.salvarViagem({ ...RIO, ritmo: 3 });
    expect(await repositorio.listarBloqueados(RIO.id)).toHaveLength(1);
  });

  it("tudo ou nada: turno fora das datas recusa e não grava nem a viagem", async () => {
    const foraDaViagem = turnoOcupado("2027-02-10", "manha");
    await expect(repositorio.salvarViagem(RIO, [foraDaViagem])).rejects.toThrow("dentro da viagem");
    expect(await repositorio.listarViagens()).toEqual([]);
  });

  it("tudo ou nada: numa edição, a viagem antiga continua intacta", async () => {
    const ceia = turnoOcupado("2026-12-24", "noite");
    await repositorio.salvarViagem(RIO, [ceia]);

    const deOutraViagem = { ...turnoOcupado("2026-12-25", "tarde"), viagem_id: OURO_PRETO.id };
    await expect(
      repositorio.salvarViagem({ ...RIO, nome_destino: "Rio" }, [deOutraViagem]),
    ).rejects.toThrow("outra viagem");

    expect((await repositorio.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");
    expect((await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => bloqueio.id)).toEqual([ceia.id]);
  });

  it("o mesmo dia e turno repetido entra uma vez só", async () => {
    await repositorio.salvarViagem(RIO, [turnoOcupado("2026-12-24", "noite"), turnoOcupado("2026-12-24", "noite")]);
    expect(await repositorio.listarBloqueados(RIO.id)).toHaveLength(1);
  });

  it("a lista vazia libera todos os turnos", async () => {
    await repositorio.salvarViagem(RIO, [turnoOcupado("2026-12-24", "noite")]);
    await repositorio.salvarViagem(RIO, []);
    expect(await repositorio.listarBloqueados(RIO.id)).toEqual([]);
  });

  it("o mesmo dia e turno com outro id troca o antigo", async () => {
    await repositorio.salvarViagem(RIO, [turnoOcupado("2026-12-24", "noite")]);
    const deNovo = turnoOcupado("2026-12-24", "noite");
    await repositorio.salvarViagem(RIO, [deNovo]);
    expect((await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => bloqueio.id)).toEqual([deNovo.id]);
  });

  it("o motivo sobrevive quando a tela devolve a lista que leu", async () => {
    await repositorio.salvarViagem(RIO);
    await repositorio.bloquearTurno({ ...turnoOcupado("2026-12-24", "noite"), motivo: "Ceia" });
    await repositorio.salvarViagem({ ...RIO, ritmo: 3 }, await repositorio.listarBloqueados(RIO.id));
    expect((await repositorio.listarBloqueados(RIO.id))[0].motivo).toBe("Ceia");
  });

  it("tudo ou nada: encurtar as datas com um turno fora delas não mexe em nada", async () => {
    await repositorio.salvarViagem(RIO);
    const passeio = atividade({ data: "2027-01-02", turno: "manha" });
    await repositorio.salvarAtividade(passeio);

    const foraDasDatasNovas = turnoOcupado("2027-01-02", "noite");
    await expect(
      repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-31" }, [foraDasDatasNovas]),
    ).rejects.toThrow("dentro da viagem");

    expect((await repositorio.viagemAtiva())?.data_fim).toBe(RIO.data_fim);
    const [salva] = await repositorio.listarAtividades(RIO.id);
    expect(salva).toMatchObject({ data: "2027-01-02", turno: "manha" });
  });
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
