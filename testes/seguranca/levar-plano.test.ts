/**
 * Levar o plano sem conta para a conta, do lado do banco (função migrar_plano), contra o Supabase
 * local. Sobe com as mesmas ids, tudo ou nada, sem duplicar quando sobe de novo, só acrescentando o
 * que a conta ainda não tem (uma cópia velha nunca grava por cima), e sem alcançar o plano de outra
 * pessoa: nem pela id de uma viagem ou atividade dela, nem chamando o banco direto com um dono forjado.
 *
 * A Ana já tem um plano na conta; a Bia leva o plano do navegador dela.
 * Roda com `npm run test:seguranca` depois de `npx supabase start`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemDoNavegador } from "@/esquemas/plano-do-navegador";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Repositorio } from "@/repositorio/tipos";
import { migrarPlanoNoBanco } from "@/servidor/plano/migrar-plano";
import { criarRepositorioNoBanco } from "@/servidor/plano/repositorio-no-banco";
import { apagarContas, configurado, criarAdmin, criarAnonimo, criarPessoa, type PessoaDeTeste } from "./apoio";

const CHAVE_REPETIDA = "23505";
const SEM_PERMISSAO = "42501";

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

function atividade(viagemId: string, campos: Partial<AtividadeEntrada> = {}): AtividadeEntrada {
  return {
    id: crypto.randomUUID(),
    viagem_id: viagemId,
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

/** Um plano do navegador: a viagem, duas atividades (uma feita) e um turno ocupado. */
function planoDoNavegador(nomeDestino: string): ViagemDoNavegador {
  const destino = viagem(nomeDestino);
  return {
    viagem: destino,
    atividades: [atividade(destino.id), atividade(destino.id, { titulo: "Pão de Açúcar", estado: "feita" })],
    bloqueios: [{ id: crypto.randomUUID(), viagem_id: destino.id, data: "2026-12-24", turno: "noite", motivo: "Ceia" }],
  };
}

describe.skipIf(!configurado)("levar o plano do navegador para a conta (função migrar_plano)", () => {
  let admin: SupabaseClient;
  let ana: PessoaDeTeste;
  let bia: PessoaDeTeste;
  let planoDaAna: Repositorio;
  let planoDaBia: Repositorio;
  const viagemDaAna = viagem("Salvador");

  beforeAll(async () => {
    admin = criarAdmin();
    ana = await criarPessoa(admin);
    bia = await criarPessoa(admin);
    planoDaAna = criarRepositorioNoBanco(ana.cliente, ana.id);
    planoDaBia = criarRepositorioNoBanco(bia.cliente, bia.id);
    await planoDaAna.salvarViagem(viagemDaAna);
  });

  afterAll(() => apagarContas(admin, [ana, bia]));

  // Cada teste começa com a conta da Bia vazia.
  beforeEach(async () => {
    const { error } = await bia.cliente.from("viagem").delete().eq("dono_id", bia.id);
    if (error) throw error;
  });

  async function oPlanoDaAnaContinuaIgual() {
    expect(await planoDaAna.listarViagens()).toMatchObject([{ ...viagemDaAna, ativa: true }]);
  }

  it("sobe a viagem com o destino do catálogo, as atividades com a origem e os turnos ocupados com as mesmas ids", async () => {
    const semDestino = planoDoNavegador("Rio de Janeiro");
    const [doRascunho, semOrigem] = semDestino.atividades;
    const programaId = RIO_DE_JANEIRO.programas[0].id;
    const doNavegador = {
      ...semDestino,
      viagem: { ...semDestino.viagem, destino_id: RIO_DE_JANEIRO.id },
      atividades: [{ ...doRascunho, origem: "rascunho" as const, sugestao_id: programaId }, semOrigem],
    };
    await migrarPlanoNoBanco(bia.cliente, [doNavegador]);

    const plano = await planoDaBia.planoAtivo();
    expect(plano?.viagem).toMatchObject({ ...doNavegador.viagem, ativa: true });
    expect(plano?.atividades.map((salva) => salva.id).sort()).toEqual(
      doNavegador.atividades.map((enviada) => enviada.id).sort(),
    );
    expect(plano?.atividades.find((salva) => salva.estado === "feita")?.feita_em).not.toBeNull();
    expect(plano?.atividades.find((salva) => salva.id === doRascunho.id)).toMatchObject({
      origem: "rascunho",
      sugestao_id: programaId,
    });
    // Do navegador de antes da origem existir: chega como manual.
    expect(plano?.atividades.find((salva) => salva.id === semOrigem.id)).toMatchObject({ origem: "manual" });
    expect(plano?.bloqueados).toEqual(doNavegador.bloqueios);
  });

  it("subir de novo não duplica nada", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    await migrarPlanoNoBanco(bia.cliente, [doNavegador]);
    await migrarPlanoNoBanco(bia.cliente, [doNavegador]);

    expect(await planoDaBia.listarViagens()).toHaveLength(1);
    expect(await planoDaBia.listarAtividades(doNavegador.viagem.id)).toHaveLength(2);
    expect(await planoDaBia.listarBloqueados(doNavegador.viagem.id)).toHaveLength(1);
  });

  it("subir de novo uma cópia velha não desfaz o que a pessoa mudou na conta", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    await migrarPlanoNoBanco(bia.cliente, [doNavegador]);

    // Na conta, a Bia renomeia a viagem, tira o turno ocupado e marca o almoço como feito.
    const [almoco] = doNavegador.atividades;
    await planoDaBia.salvarViagem({ ...doNavegador.viagem, nome_destino: "Rio e Niterói" }, []);
    await planoDaBia.salvarAtividade({ ...almoco, titulo: "Almoço na Urca", estado: "feita" });

    // A cópia que ficou no navegador sobe de novo, com uma atividade nova feita lá depois.
    const novaNoNavegador = atividade(doNavegador.viagem.id, { titulo: "Escadaria Selarón" });
    await migrarPlanoNoBanco(bia.cliente, [
      { ...doNavegador, atividades: [...doNavegador.atividades, novaNoNavegador] },
    ]);

    expect((await planoDaBia.listarViagens())[0].nome_destino).toBe("Rio e Niterói");
    expect(await planoDaBia.listarBloqueados(doNavegador.viagem.id)).toEqual([]);
    const atividades = await planoDaBia.listarAtividades(doNavegador.viagem.id);
    expect(atividades.find((salva) => salva.id === almoco.id)).toMatchObject({
      titulo: "Almoço na Urca",
      estado: "feita",
    });
    // O que a conta ainda não tinha entra.
    expect(atividades.map((salva) => salva.id)).toContain(novaNoNavegador.id);
  });

  it("em partes: a parte seguinte repete a viagem só para levar mais atividades", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    const [primeira, segunda] = doNavegador.atividades;
    await migrarPlanoNoBanco(bia.cliente, [{ ...doNavegador, atividades: [primeira] }]);
    await migrarPlanoNoBanco(bia.cliente, [{ ...doNavegador, atividades: [segunda], bloqueios: [] }]);

    expect(await planoDaBia.listarAtividades(doNavegador.viagem.id)).toHaveLength(2);
    // A viagem já estava na conta: a lista vazia da segunda parte não apagou o turno ocupado.
    expect(await planoDaBia.listarBloqueados(doNavegador.viagem.id)).toEqual(doNavegador.bloqueios);
  });

  it("numa conta que já tem viagem ativa, a que sobe fica guardada sem virar a ativa", async () => {
    const naConta = viagem("Recife");
    await planoDaBia.salvarViagem(naConta);
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    await migrarPlanoNoBanco(bia.cliente, [doNavegador]);

    const viagens = await planoDaBia.listarViagens();
    expect(viagens.find((salva) => salva.id === naConta.id)?.ativa).toBe(true);
    expect(viagens.find((salva) => salva.id === doNavegador.viagem.id)?.ativa).toBe(false);
  });

  it("tudo ou nada: uma atividade inválida e nada do plano entra na conta", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    const foraDasDatas = atividade(doNavegador.viagem.id, { data: "2027-02-10" });
    const segunda = planoDoNavegador("Ouro Preto");
    await expect(
      migrarPlanoNoBanco(bia.cliente, [doNavegador, { ...segunda, atividades: [foraDasDatas] }]),
    ).rejects.toThrow("dentro da viagem");
    expect(await planoDaBia.listarViagens()).toEqual([]);
  });

  it("uma viagem com a id de uma viagem de outra pessoa barra o plano inteiro", async () => {
    const comAIdDaAna = { ...planoDoNavegador("Invadido"), viagem: { ...viagemDaAna, nome_destino: "Invadido" } };
    const atividadesDaAna = comAIdDaAna.atividades.map((item) => ({ ...item, viagem_id: viagemDaAna.id }));
    await expect(
      migrarPlanoNoBanco(bia.cliente, [{ ...comAIdDaAna, atividades: atividadesDaAna, bloqueios: [] }]),
    ).rejects.toMatchObject({ codigo: CHAVE_REPETIDA });

    expect(await planoDaBia.listarViagens()).toEqual([]);
    await oPlanoDaAnaContinuaIgual();
    expect(await planoDaAna.listarAtividades(viagemDaAna.id)).toEqual([]);
  });

  it("uma atividade apontando para a viagem de outra pessoa barra o plano inteiro", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    const naViagemDaAna = atividade(viagemDaAna.id, { titulo: "Intrusa" });
    await expect(
      migrarPlanoNoBanco(bia.cliente, [{ ...doNavegador, atividades: [naViagemDaAna] }]),
    ).rejects.toThrow("Viagem não encontrada");

    expect(await planoDaBia.listarViagens()).toEqual([]);
    expect(await planoDaAna.listarAtividades(viagemDaAna.id)).toEqual([]);
  });

  it("uma atividade com a id de uma atividade de outra pessoa barra o plano inteiro", async () => {
    const daAna = await planoDaAna.salvarAtividade(atividade(viagemDaAna.id, { titulo: "Acarajé" }));
    try {
      const doNavegador = planoDoNavegador("Rio de Janeiro");
      const comAIdDaAna = atividade(doNavegador.viagem.id, { id: daAna.id, titulo: "Invadido" });
      await expect(
        migrarPlanoNoBanco(bia.cliente, [{ ...doNavegador, atividades: [comAIdDaAna] }]),
      ).rejects.toMatchObject({ codigo: SEM_PERMISSAO });

      expect(await planoDaBia.listarViagens()).toEqual([]);
      expect(await planoDaAna.listarAtividades(viagemDaAna.id)).toMatchObject([{ id: daAna.id, titulo: "Acarajé" }]);
    } finally {
      await admin.from("atividade").delete().eq("id", daAna.id);
    }
  });

  it("chamando o banco direto, um dono forjado é ignorado: o plano fica com quem entrou", async () => {
    const doNavegador = planoDoNavegador("Rio de Janeiro");
    const forjado = { ...doNavegador, viagem: { ...doNavegador.viagem, dono_id: ana.id } };
    const { error } = await bia.cliente.rpc("migrar_plano", { viagens: [forjado] });
    expect(error).toBeNull();

    expect((await planoDaBia.listarViagens()).map((salva) => salva.id)).toEqual([doNavegador.viagem.id]);
    await oPlanoDaAnaContinuaIgual();
  });

  it("sem entrar, a função não roda", async () => {
    const { error } = await criarAnonimo().rpc("migrar_plano", { viagens: [planoDoNavegador("Sem conta")] });
    expect(error?.code).toBe(SEM_PERMISSAO);
  });
});
