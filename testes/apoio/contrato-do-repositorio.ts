import { beforeEach, describe, expect, it } from "vitest";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Repositorio } from "@/repositorio/tipos";

/**
 * O que todo repositório faz, do jeito que as telas esperam. Roda contra o do navegador
 * (testes/unidade/repositorio-local.test.ts) e contra o do banco
 * (testes/seguranca/repositorio-no-banco.test.ts), para os dois modos se comportarem igual.
 *
 * `novoRepositorio` entrega um repositório vazio para cada teste. As ids também são novas a cada
 * teste: no banco, a id de uma viagem vale para todo mundo, e duas pessoas não podem usar a mesma.
 */
export function contratoDoRepositorio(novoRepositorio: () => Promise<Repositorio>) {
  let repositorio: Repositorio;
  let RIO: ViagemEntrada;
  let OURO_PRETO: ViagemEntrada;

  beforeEach(async () => {
    repositorio = await novoRepositorio();
    RIO = {
      id: crypto.randomUUID(),
      nome_destino: "Rio de Janeiro",
      fuso: "America/Sao_Paulo",
      data_inicio: "2026-12-19",
      data_fim: "2027-01-03",
      ritmo: 2,
      gostos: [],
    };
    OURO_PRETO = { ...RIO, id: crypto.randomUUID(), nome_destino: "Ouro Preto" };
  });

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

  function turnoOcupado(data: string, turno: "manha" | "tarde" | "noite"): TurnoBloqueadoEntrada {
    return { id: crypto.randomUUID(), viagem_id: RIO.id, data, turno };
  }

  describe("viagens", () => {
    it("começa sem viagem", async () => {
      expect(await repositorio.viagemAtiva()).toBeNull();
      expect(await repositorio.planoAtivo()).toBeNull();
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

    it("atualizar mantém criado_em e grava o que mudou", async () => {
      const criada = await repositorio.salvarViagem(RIO);
      const editada = await repositorio.salvarViagem({ ...RIO, ritmo: 3, gostos: ["praia", "museus"] });
      expect(editada.criado_em).toBe(criada.criado_em);
      expect(editada).toMatchObject({ ritmo: 3, gostos: ["praia", "museus"], ativa: true });
    });

    it("guarda o destino do catálogo em todas as leituras, e esquece quando o destino vira livre", async () => {
      await repositorio.salvarViagem({ ...RIO, destino_id: RIO_DE_JANEIRO.id });
      expect((await repositorio.viagemAtiva())?.destino_id).toBe(RIO_DE_JANEIRO.id);
      expect((await repositorio.planoAtivo())?.viagem.destino_id).toBe(RIO_DE_JANEIRO.id);
      expect((await repositorio.viagemAtivaComBloqueados())?.viagem.destino_id).toBe(RIO_DE_JANEIRO.id);

      await repositorio.salvarViagem({ ...RIO, nome_destino: "Niterói", destino_id: null });
      expect(await repositorio.viagemAtiva()).toMatchObject({ nome_destino: "Niterói", destino_id: null });
    });

    it("recusa viagem inválida sem gravar nada", async () => {
      await expect(repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-01" })).rejects.toThrow();
      expect(await repositorio.listarViagens()).toEqual([]);
    });

    it("recusa ativar viagem que não existe", async () => {
      await expect(repositorio.ativarViagem(OURO_PRETO.id)).rejects.toThrow("Viagem não encontrada");
    });
  });

  describe("atividades", () => {
    beforeEach(async () => {
      await repositorio.salvarViagem(RIO);
    });

    it("salva e lista", async () => {
      const almoco = atividade({ horario: "13:30", local: "Urca", nota: "Pedir o pastel" });
      const salva = await repositorio.salvarAtividade(almoco);
      expect(salva).toMatchObject({ ...almoco, feita_em: null, apagado_em: null });
      expect(await repositorio.listarAtividades(RIO.id)).toEqual([salva]);
    });

    it("o que foi lido salva de novo sem mudar nada (as telas devolvem o que leram)", async () => {
      await repositorio.salvarAtividade(atividade({ horario: "08:00", categoria: "ar_livre" }));
      const [lida] = await repositorio.listarAtividades(RIO.id);
      const { feita_em, criado_em, atualizado_em, apagado_em, ...entrada } = lida;
      await expect(repositorio.salvarAtividade(entrada)).resolves.toMatchObject(entrada);
    });

    it("marca feita_em ao fazer, mantém ao editar e limpa ao desmarcar", async () => {
      const almoco = atividade();
      await repositorio.salvarAtividade(almoco);

      const feita = await repositorio.salvarAtividade({ ...almoco, estado: "feita" });
      expect(feita.feita_em).not.toBeNull();

      const editada = await repositorio.salvarAtividade({ ...almoco, estado: "feita", titulo: "Almoço na Urca" });
      expect(editada.feita_em).toBe(feita.feita_em);

      const desmarcada = await repositorio.salvarAtividade({ ...almoco, estado: "planejada" });
      expect(desmarcada.feita_em).toBeNull();
    });

    it("guarda de onde a atividade veio, e editar não troca a origem", async () => {
      const doRascunho = atividade({ origem: "rascunho", sugestao_id: RIO_DE_JANEIRO.programas[0].id });
      const semOrigem = atividade({ titulo: "Jantar no Leme" });
      await repositorio.salvarAtividades([doRascunho, semOrigem]);

      // A gaveta de editar não manda a origem: a atividade continua sendo do rascunho.
      const { origem, sugestao_id, ...editadaNaGaveta } = doRascunho;
      await repositorio.salvarAtividade({ ...editadaNaGaveta, titulo: "Cristo pela manhã" });

      const daOrigem = (lista: AtividadeEntrada[] | undefined, id: string) =>
        lista?.find((lida) => lida.id === id);
      for (const lista of [await repositorio.listarAtividades(RIO.id), (await repositorio.planoAtivo())?.atividades]) {
        expect(daOrigem(lista, doRascunho.id)).toMatchObject({ titulo: "Cristo pela manhã", origem, sugestao_id });
        expect(daOrigem(lista, semOrigem.id)).toMatchObject({ origem: "manual", sugestao_id: null });
      }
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

    it("Ficou para trás muda só o estado das planejadas, e ignora as outras", async () => {
      const planejada = atividade({ titulo: "Almoço no Bar Urca" });
      const feita = atividade({ estado: "feita" });
      const apagada = atividade();
      const seDerTempo = atividade({ data: null, turno: null });
      await repositorio.salvarAtividades([planejada, feita, apagada, seDerTempo]);
      await repositorio.apagarAtividades([apagada.id]);
      // Outro aparelho mudou o título depois que esta tela leu a atividade.
      await repositorio.salvarAtividade({ ...planejada, titulo: "Almoço na Urca" });

      const ids = [planejada.id, feita.id, apagada.id, seDerTempo.id, crypto.randomUUID()];
      const marcadas = await repositorio.marcarComoFicouParaTras(ids);
      expect(marcadas.map((marcada) => [marcada.id, marcada.estado, marcada.titulo])).toEqual([
        [planejada.id, "ficou_para_tras", "Almoço na Urca"],
      ]);

      const estados = Object.fromEntries(
        (await repositorio.listarAtividades(RIO.id)).map((salva) => [salva.id, salva.estado]),
      );
      expect(estados).toEqual({ [planejada.id]: "ficou_para_tras", [feita.id]: "feita", [seDerTempo.id]: "planejada" });

      // Marcar de novo não muda nada.
      expect(await repositorio.marcarComoFicouParaTras([planejada.id])).toEqual([]);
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

    it("recusa mudar uma atividade de viagem", async () => {
      await repositorio.salvarViagem(OURO_PRETO);
      const almoco = atividade();
      await repositorio.salvarAtividade(almoco);
      await expect(repositorio.salvarAtividade({ ...almoco, viagem_id: OURO_PRETO.id })).rejects.toThrow(
        "outra viagem",
      );
    });

    it("recusa data fora da viagem", async () => {
      await expect(repositorio.salvarAtividade(atividade({ data: "2027-02-01" }))).rejects.toThrow("dentro da viagem");
      expect(await repositorio.listarAtividades(RIO.id)).toEqual([]);
    });

    it("recusa campo a mais (mesmo esquema do servidor)", async () => {
      const forjada = { ...atividade(), dono_id: crypto.randomUUID() } as AtividadeEntrada;
      await expect(repositorio.salvarAtividade(forjada)).rejects.toThrow();
    });

    it("encurtar a viagem manda o que ficou fora para Se der tempo", async () => {
      const dentro = atividade({ data: "2026-12-20", turno: "manha" });
      const fora = atividade({ data: "2027-01-02", turno: "noite" });
      const atrasada = atividade({ data: "2027-01-01", turno: "tarde", estado: "ficou_para_tras" });
      await repositorio.salvarAtividades([dentro, fora, atrasada]);
      await repositorio.bloquearTurno(turnoOcupado("2027-01-03", "tarde"));

      await repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-31" });

      const lista = await repositorio.listarAtividades(RIO.id);
      expect(lista.find((item) => item.id === dentro.id)).toMatchObject({ data: "2026-12-20", turno: "manha" });
      expect(lista.find((item) => item.id === fora.id)).toMatchObject({
        data: null,
        turno: null,
        turno_preferido: "noite",
      });
      // Fora das datas não existe mais um dia que tenha passado: volta a planejada.
      expect(lista.find((item) => item.id === atrasada.id)).toMatchObject({ data: null, estado: "planejada" });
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

  describe("turnos bloqueados", () => {
    beforeEach(async () => {
      await repositorio.salvarViagem(RIO);
    });

    it("bloqueia, lista e desbloqueia", async () => {
      const ceia = { ...turnoOcupado("2026-12-24", "noite"), motivo: "Preparativos da ceia" };
      await repositorio.bloquearTurno(ceia);
      expect(await repositorio.listarBloqueados(RIO.id)).toEqual([ceia]);

      await repositorio.desbloquearTurno(ceia.id);
      expect(await repositorio.listarBloqueados(RIO.id)).toEqual([]);
    });

    it("bloquear de novo o mesmo turno só troca o motivo", async () => {
      const primeiro = await repositorio.bloquearTurno({ ...turnoOcupado("2026-12-24", "noite"), motivo: "Ceia" });
      await repositorio.bloquearTurno({ ...turnoOcupado("2026-12-24", "noite"), motivo: "Ceia em família" });
      expect(await repositorio.listarBloqueados(RIO.id)).toEqual([{ ...primeiro, motivo: "Ceia em família" }]);
    });

    it("lista na ordem do dia e do turno", async () => {
      await repositorio.bloquearTurno(turnoOcupado("2026-12-25", "manha"));
      await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "noite"));
      await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "manha"));
      const ordem = (await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => `${bloqueio.data} ${bloqueio.turno}`);
      expect(ordem).toEqual(["2026-12-24 manha", "2026-12-24 noite", "2026-12-25 manha"]);
    });
  });

  describe("salvar a viagem junto com os turnos ocupados (tela de férias)", () => {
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
      await repositorio.salvarViagem(RIO, [turnoOcupado("2026-12-24", "noite")]);
      await repositorio.salvarViagem({ ...RIO, ritmo: 3 });
      expect(await repositorio.listarBloqueados(RIO.id)).toHaveLength(1);
    });

    it("tudo ou nada: turno fora das datas recusa e não grava nem a viagem", async () => {
      await expect(repositorio.salvarViagem(RIO, [turnoOcupado("2027-02-10", "manha")])).rejects.toThrow(
        "dentro da viagem",
      );
      expect(await repositorio.listarViagens()).toEqual([]);
    });

    it("tudo ou nada: numa edição, a viagem antiga continua intacta", async () => {
      const ceia = turnoOcupado("2026-12-24", "noite");
      await repositorio.salvarViagem(RIO, [ceia]);

      const deOutraViagem = { ...turnoOcupado("2026-12-25", "tarde"), viagem_id: OURO_PRETO.id };
      await expect(repositorio.salvarViagem({ ...RIO, nome_destino: "Rio" }, [deOutraViagem])).rejects.toThrow(
        "outra viagem",
      );

      expect((await repositorio.viagemAtiva())?.nome_destino).toBe("Rio de Janeiro");
      expect((await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => bloqueio.id)).toEqual([ceia.id]);
    });

    it("o mesmo dia e turno repetido entra uma vez só, e fica o primeiro", async () => {
      const primeiro = turnoOcupado("2026-12-24", "noite");
      await repositorio.salvarViagem(RIO, [primeiro, turnoOcupado("2026-12-24", "noite")]);
      expect((await repositorio.listarBloqueados(RIO.id)).map((bloqueio) => bloqueio.id)).toEqual([primeiro.id]);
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
      await expect(repositorio.salvarViagem({ ...RIO, data_fim: "2026-12-31" }, [foraDasDatasNovas])).rejects.toThrow(
        "dentro da viagem",
      );

      expect((await repositorio.viagemAtiva())?.data_fim).toBe(RIO.data_fim);
      const [salva] = await repositorio.listarAtividades(RIO.id);
      expect(salva).toMatchObject({ data: "2027-01-02", turno: "manha" });
    });
  });

  describe("o plano ativo numa leitura só", () => {
    it("traz a viagem ativa, as atividades sem as apagadas e os turnos bloqueados", async () => {
      await repositorio.salvarViagem(RIO);
      await repositorio.salvarViagem(OURO_PRETO); // não é a ativa
      const almoco = await repositorio.salvarAtividade(atividade());
      const apagada = await repositorio.salvarAtividade(atividade({ titulo: "Apagada" }));
      await repositorio.apagarAtividades([apagada.id]);
      const ceia = await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "noite"));

      const plano = await repositorio.planoAtivo();
      expect(plano?.viagem.id).toBe(RIO.id);
      expect(plano?.atividades).toEqual([almoco]);
      expect(plano?.bloqueados).toEqual([ceia]);
    });

    it("vem igual às leituras de cada parte, na mesma ordem", async () => {
      await repositorio.salvarViagem(RIO);
      // As cópias de "Repetir todo dia" entram juntas: a ordem desempata pela id.
      await repositorio.salvarAtividades([
        atividade({ titulo: "Praia", turno: "manha", horario: "08:30", nota: "Levar guarda-sol", categoria: "ar_livre" }),
        atividade({ titulo: "Museu", data: null, turno: null, turno_preferido: "tarde", prioridade: "alta" }),
        atividade({ titulo: "Feita", estado: "feita" }),
      ]);
      await repositorio.bloquearTurno(turnoOcupado("2026-12-25", "manha"));
      await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "noite"));
      await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "manha"));

      const plano = await repositorio.planoAtivo();
      expect(plano?.viagem).toEqual(await repositorio.viagemAtiva());
      expect(plano?.atividades).toEqual(await repositorio.listarAtividades(RIO.id));
      expect(plano?.bloqueados).toEqual(await repositorio.listarBloqueados(RIO.id));
    });

    it("sem viagem ativa, não há plano", async () => {
      expect(await repositorio.planoAtivo()).toBeNull();
      expect(await repositorio.viagemAtivaComBloqueados()).toBeNull();
    });

    it("para a tela Férias, a viagem e os turnos ocupados, sem as atividades", async () => {
      await repositorio.salvarViagem(RIO);
      await repositorio.salvarAtividade(atividade());
      const ceia = await repositorio.bloquearTurno(turnoOcupado("2026-12-24", "noite"));

      const lida = await repositorio.viagemAtivaComBloqueados();
      expect(lida).toEqual({ viagem: await repositorio.viagemAtiva(), bloqueados: [ceia] });
    });
  });
}
