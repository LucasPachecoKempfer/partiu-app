/**
 * As gravações do plano com conta (funções do Postgres) contra quem tenta mexer no plano de outra
 * pessoa: pela id da viagem, pela id de uma atividade ou de um turno ocupado, ou chamando o banco
 * direto, sem o Zod do servidor no meio. Tudo tem que falhar e deixar o plano da outra como estava.
 *
 * A Ana é a dona do plano; a Bia ataca. Roda com `npm run test:seguranca` depois de `npx supabase start`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Repositorio } from "@/repositorio/tipos";
import { criarRepositorioNoBanco } from "@/servidor/plano/repositorio-no-banco";
import { exigirViagensDoUsuario, NaoEncontrado } from "@/servidor/seguranca/posse";
import { apagarContas, configurado, criarAdmin, criarAnonimo, criarPessoa, type PessoaDeTeste } from "./apoio";

/** Códigos de erro do Postgres que dizem quem barrou o ataque. */
const CHAVE_REPETIDA = "23505"; // a id já existe, com outra dona: a chave primária barra
const SEM_PERMISSAO = "42501"; // a RLS ou a falta de permissão na função barra

function viagem(nomeDestino: string): ViagemEntrada {
  return {
    id: crypto.randomUUID(),
    nome_destino: nomeDestino,
    fuso: "America/Sao_Paulo",
    data_inicio: "2026-12-19",
    data_fim: "2027-01-03",
    ritmo: 2,
    gostos: [],
  };
}

function atividade(viagemId: string, titulo: string): AtividadeEntrada {
  return {
    id: crypto.randomUUID(),
    viagem_id: viagemId,
    titulo,
    data: "2026-12-22",
    turno: "tarde",
    duracao: "rapidinho",
    prioridade: "normal",
    ao_ar_livre: false,
    data_fixa: false,
    ordem: 0,
    estado: "planejada",
  };
}

function turnoOcupado(viagemId: string, data: string, motivo?: string): TurnoBloqueadoEntrada {
  return { id: crypto.randomUUID(), viagem_id: viagemId, data, turno: "noite", motivo };
}

describe.skipIf(!configurado)("gravações do plano: uma pessoa não alcança o plano de outra", () => {
  let admin: SupabaseClient;
  let ana: PessoaDeTeste;
  let bia: PessoaDeTeste;
  let planoDaAna: Repositorio;
  let planoDaBia: Repositorio;

  const viagemDaAna = viagem("Rio de Janeiro");
  const almocoDaAna = atividade(viagemDaAna.id, "Almoço no Bar Urca");
  const ceiaDaAna = turnoOcupado(viagemDaAna.id, "2026-12-24", "Ceia");
  const viagemDaBia = viagem("Salvador");

  beforeAll(async () => {
    admin = criarAdmin();
    ana = await criarPessoa(admin);
    bia = await criarPessoa(admin);
    planoDaAna = criarRepositorioNoBanco(ana.cliente, ana.id);
    planoDaBia = criarRepositorioNoBanco(bia.cliente, bia.id);
    await planoDaAna.salvarViagem(viagemDaAna, [ceiaDaAna]);
    await planoDaAna.salvarAtividade(almocoDaAna);
    await planoDaBia.salvarViagem(viagemDaBia);
  });

  afterAll(() => apagarContas(admin, [ana, bia]));

  /** Conferido depois de cada ataque: a Ana vê o plano exatamente como deixou. */
  async function oPlanoDaAnaContinuaIgual() {
    const plano = await planoDaAna.planoAtivo();
    expect(plano?.viagem).toMatchObject({ ...viagemDaAna, ativa: true });
    expect(plano?.atividades).toMatchObject([{ ...almocoDaAna, apagado_em: null }]);
    expect(plano?.bloqueados).toEqual([ceiaDaAna]);
  }

  describe("pelo caminho do app (o repositório que as ações usam)", () => {
    it("não grava atividade na viagem de outra pessoa", async () => {
      await expect(planoDaBia.salvarAtividade(atividade(viagemDaAna.id, "Intrusa"))).rejects.toThrow(
        "Viagem não encontrada",
      );
      await oPlanoDaAnaContinuaIgual();
    });

    it("não sobrescreve a viagem de outra pessoa usando a id dela", async () => {
      await expect(planoDaBia.salvarViagem({ ...viagemDaAna, nome_destino: "Invadido" })).rejects.toMatchObject({
        codigo: CHAVE_REPETIDA,
      });
      await oPlanoDaAnaContinuaIgual();
    });

    it("não sobrescreve a atividade de outra pessoa usando a id dela", async () => {
      const comAIdDaAna = { ...atividade(viagemDaBia.id, "Invadido"), id: almocoDaAna.id };
      // A linha da Ana é invisível para a Bia, e o "insert ... on conflict do update" dá erro em vez de alterar.
      await expect(planoDaBia.salvarAtividade(comAIdDaAna)).rejects.toMatchObject({ codigo: SEM_PERMISSAO });
      await oPlanoDaAnaContinuaIgual();
    });

    it("não apaga nem traz de volta atividade de outra pessoa, nem misturada com as próprias", async () => {
      const daBia = await planoDaBia.salvarAtividade(atividade(viagemDaBia.id, "Acarajé"));

      await expect(planoDaBia.apagarAtividades([almocoDaAna.id])).rejects.toThrow("Atividade não encontrada");
      await expect(planoDaBia.desfazerApagar([almocoDaAna.id])).rejects.toThrow("Atividade não encontrada");
      await expect(planoDaBia.apagarAtividades([daBia.id, almocoDaAna.id])).rejects.toThrow(
        "Atividade não encontrada",
      );

      // Tudo ou nada: a atividade da própria Bia também não foi apagada.
      const idsDaBia = (await planoDaBia.listarAtividades(viagemDaBia.id)).map((salva) => salva.id);
      expect(idsDaBia).toContain(daBia.id);
      await oPlanoDaAnaContinuaIgual();
    });

    it("não marca como Ficou para trás a atividade de outra pessoa", async () => {
      expect(await planoDaBia.marcarComoFicouParaTras([almocoDaAna.id])).toEqual([]);
      await oPlanoDaAnaContinuaIgual();
    });

    it("não ativa a viagem de outra pessoa", async () => {
      await expect(planoDaBia.ativarViagem(viagemDaAna.id)).rejects.toThrow("Viagem não encontrada");
      expect((await planoDaBia.viagemAtiva())?.id).toBe(viagemDaBia.id);
      await oPlanoDaAnaContinuaIgual();
    });

    it("não ocupa turno na viagem de outra pessoa", async () => {
      await expect(planoDaBia.bloquearTurno(turnoOcupado(viagemDaAna.id, "2026-12-25"))).rejects.toThrow(
        "Viagem não encontrada",
      );
      await expect(
        planoDaBia.salvarViagem(viagemDaBia, [turnoOcupado(viagemDaAna.id, "2026-12-25")]),
      ).rejects.toThrow("outra viagem");
      await oPlanoDaAnaContinuaIgual();
    });

    it("não troca o turno ocupado de outra pessoa usando a id dele", async () => {
      const comAIdDaAna = { ...ceiaDaAna, viagem_id: viagemDaBia.id, motivo: "Invadido" };
      await expect(planoDaBia.bloquearTurno(comAIdDaAna)).rejects.toMatchObject({ codigo: CHAVE_REPETIDA });
      await expect(planoDaBia.salvarViagem(viagemDaBia, [comAIdDaAna])).rejects.toMatchObject({
        codigo: CHAVE_REPETIDA,
      });
      await oPlanoDaAnaContinuaIgual();
    });

    it("não libera o turno ocupado de outra pessoa", async () => {
      await planoDaBia.desbloquearTurno(ceiaDaAna.id); // a RLS esconde a linha: nada é apagado
      await oPlanoDaAnaContinuaIgual();
    });

    it("não lê o plano de outra pessoa", async () => {
      expect(await planoDaBia.listarAtividades(viagemDaAna.id)).toEqual([]);
      expect(await planoDaBia.listarBloqueados(viagemDaAna.id)).toEqual([]);
      expect((await planoDaBia.listarViagens()).map((salva) => salva.id)).not.toContain(viagemDaAna.id);
    });

    it("a leitura do plano numa ida só traz só o plano de quem chamou", async () => {
      const plano = await planoDaBia.planoAtivo();
      expect(plano?.viagem.id).toBe(viagemDaBia.id);
      const idsLidos = [...(plano?.atividades ?? []), ...(plano?.bloqueados ?? [])].map((lido) => lido.id);
      expect(idsLidos).not.toContain(almocoDaAna.id);
      expect(idsLidos).not.toContain(ceiaDaAna.id);
      expect((await planoDaBia.viagemAtivaComBloqueados())?.viagem.id).toBe(viagemDaBia.id);
    });

    it("a RLS segura a leitura mesmo se o servidor errar quem é a pessoa", async () => {
      // No app, a id vem da sessão. Aqui a Bia, com a própria sessão, finge ser a Ana.
      const comAIdDaAna = criarRepositorioNoBanco(bia.cliente, ana.id);
      expect(await comAIdDaAna.viagemAtiva()).toBeNull();
      expect((await comAIdDaAna.planoAtivo())?.viagem.id).toBe(viagemDaBia.id);
      expect(await comAIdDaAna.listarViagens()).toEqual([]);
    });
  });

  describe("a posse que as ações conferem antes do banco (exigirViagensDoUsuario)", () => {
    const daBia = () => ({ supabase: bia.cliente, usuarioId: bia.id });

    it("deixa passar as viagens da própria pessoa, mesmo repetidas", async () => {
      await expect(exigirViagensDoUsuario(daBia(), [viagemDaBia.id, viagemDaBia.id])).resolves.toBeUndefined();
    });

    it("barra a lista inteira se uma viagem for de outra pessoa ou não existir", async () => {
      const listasComIntrusa = [
        [viagemDaAna.id],
        [viagemDaBia.id, viagemDaAna.id],
        [viagemDaBia.id, crypto.randomUUID()],
      ];
      for (const viagemIds of listasComIntrusa) {
        await expect(exigirViagensDoUsuario(daBia(), viagemIds)).rejects.toBeInstanceOf(NaoEncontrado);
      }
    });

    it("não acredita no dono que vem de fora: com o id da Ana, a sessão da Bia não vê a viagem dela", async () => {
      const comODonoTrocado = { supabase: bia.cliente, usuarioId: ana.id };
      await expect(exigirViagensDoUsuario(comODonoTrocado, [viagemDaAna.id])).rejects.toBeInstanceOf(NaoEncontrado);
    });
  });

  describe("chamando o banco direto, sem o Zod do servidor", () => {
    it("a viagem fica com quem chamou, mesmo com dono_id e ativa forjados no corpo", async () => {
      const forjada = { ...viagem("Recife"), dono_id: ana.id, ativa: true };
      const { data, error } = await bia.cliente.rpc("salvar_viagem", { entrada: forjada });
      expect(error).toBeNull();
      // A Bia já tem uma viagem ativa: a nova nasce inativa, seja qual for o `ativa` do corpo.
      expect(data).toMatchObject({ id: forjada.id, dono_id: bia.id, ativa: false });

      const vistaPelaAna = await ana.cliente.from("viagem").select("id").eq("id", forjada.id);
      expect(vistaPelaAna.data).toEqual([]);
    });

    it("quando foi feita, apagada e criada quem marca é o banco", async () => {
      const antigo = "2000-01-01T00:00:00+00:00";
      const forjada = {
        ...atividade(viagemDaBia.id, "Pelourinho"),
        feita_em: antigo,
        apagado_em: antigo,
        criado_em: antigo,
      };
      const { data, error } = await bia.cliente.rpc("salvar_atividades", { atividades: [forjada] });
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data[0]).toMatchObject({ id: forjada.id, feita_em: null, apagado_em: null });
      expect(data[0].criado_em).not.toBe(antigo);
    });

    it("sem entrar, nenhuma gravação roda", async () => {
      const anonimo = criarAnonimo();
      const chamadas: Record<string, Record<string, unknown>> = {
        salvar_viagem: { entrada: viagem("Sem conta") },
        ativar_viagem: { id_da_viagem: viagemDaAna.id },
        salvar_atividades: { atividades: [] },
        marcar_atividades_apagadas: { ids: [almocoDaAna.id], apagada: true },
        marcar_ficou_para_tras: { ids: [almocoDaAna.id] },
        bloquear_turno: { entrada: turnoOcupado(viagemDaAna.id, "2026-12-26") },
        ler_plano_ativo: {},
      };
      for (const [funcao, argumentos] of Object.entries(chamadas)) {
        const { error } = await anonimo.rpc(funcao, argumentos);
        expect(error?.code, funcao).toBe(SEM_PERMISSAO);
      }
      await oPlanoDaAnaContinuaIgual();
    });

    it("as funções de apoio (esquema interno) ficam fora da API", async () => {
      const argumentos = { id_da_viagem: viagemDaAna.id };
      const comoSeFossePublica = await bia.cliente.rpc("viagem_da_pessoa", argumentos);
      expect(comoSeFossePublica.error?.code).toBe("PGRST202"); // não existe no esquema public
      const peloEsquema = await bia.cliente.schema("interno").rpc("viagem_da_pessoa", argumentos);
      expect(peloEsquema.error?.code).toBe("PGRST106"); // esquema que a API não publica
    });
  });
});
