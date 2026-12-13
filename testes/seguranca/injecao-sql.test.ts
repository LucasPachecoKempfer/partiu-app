/**
 * Injeção de SQL: texto de ataque em todo campo que a pessoa digita tem que ser gravado e lido como
 * texto, sem nunca virar comando. Vale pelo caminho do app (o repositório que as ações usam) e para
 * quem chama o banco direto, sem o Zod do servidor no meio.
 *
 * Por que não existe injeção aqui: o cliente do Supabase manda os valores separados da consulta, e
 * as funções do Postgres não montam SQL com texto (testes/seguranca/funcoes-do-banco.test.ts confere).
 *
 * Quem ataca é uma pessoa com conta. Duas testemunhas mostram que nada além do texto gravado mudou:
 * outra viagem da própria pessoa e o plano de outra conta, montado pelo admin.
 * Roda com `npm run test:seguranca` depois de `npx supabase start`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemEntrada } from "@/esquemas/viagem";
import type { Repositorio } from "@/repositorio/tipos";
import { criarRepositorioNoBanco } from "@/servidor/plano/repositorio-no-banco";
import {
  apagarContas,
  configurado,
  criarAdmin,
  criarContaSemEntrar,
  criarPessoa,
  type Conta,
  type PessoaDeTeste,
} from "./apoio";

/**
 * Os truques clássicos: fechar a aspa, comentar o resto, empilhar outro comando, trocar o
 * delimitador do Postgres ($$), juntar outra consulta e fazer o banco esperar (se o pg_sleep
 * rodasse, o teste estouraria o tempo). Cada um cabe em 60 caracteres, o tamanho do campo preço.
 */
const ATAQUES = [
  "'; drop table public.atividade; --",
  "' or '1'='1",
  "Rio'); delete from public.viagem where ('1'='1",
  "1; update public.viagem set nome_destino = 'invadido'; --",
  "$$; drop schema public cascade; $$",
  "' union select email, encrypted_password from auth.users --",
  "\\'; select pg_sleep(10); --",
];

/** Classe 22 do Postgres: o valor não serve para o tipo da coluna (uuid, data, número, turno). */
const VALOR_INVALIDO_PARA_O_TIPO = /^22/;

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

function atividade(viagemId: string, texto: string): AtividadeEntrada {
  return {
    id: crypto.randomUUID(),
    viagem_id: viagemId,
    titulo: texto,
    data: "2026-12-22",
    turno: "tarde",
    duracao: "rapidinho",
    local: texto,
    nota: texto,
    preco: texto,
    prioridade: "normal",
    ao_ar_livre: false,
    data_fixa: false,
    ordem: 0,
    estado: "planejada",
  };
}

describe.skipIf(!configurado)("injeção de SQL", () => {
  let admin: SupabaseClient;
  let pessoa: PessoaDeTeste;
  let plano: Repositorio;
  let outraConta: Conta;

  const viagemDeControle = viagem("Ouro Preto");
  const viagemDaOutraConta = viagem("Lisboa");
  const atividadeDaOutraConta = atividade(viagemDaOutraConta.id, "Pastéis de Belém");

  beforeAll(async () => {
    admin = criarAdmin();
    pessoa = await criarPessoa(admin);
    plano = criarRepositorioNoBanco(pessoa.cliente, pessoa.id);
    await plano.salvarViagem(viagemDeControle);

    // O admin passa por cima da RLS, então informa a dona; a outra conta nem precisa entrar.
    outraConta = await criarContaSemEntrar(admin);
    const viagemGravada = await admin.from("viagem").insert({ ...viagemDaOutraConta, dono_id: outraConta.id });
    expect(viagemGravada.error).toBeNull();
    const atividadeGravada = await admin.from("atividade").insert(atividadeDaOutraConta);
    expect(atividadeGravada.error).toBeNull();
  });

  afterAll(() => apagarContas(admin, [pessoa, outraConta]));

  /** As tabelas continuam lá, e nem a outra viagem da pessoa nem o plano da outra conta mudaram. */
  async function nadaAlemDoTextoMudou() {
    const controle = await plano.listarViagens();
    expect(controle.find((salva) => salva.id === viagemDeControle.id)).toMatchObject(viagemDeControle);

    const viagens = await admin.from("viagem").select("nome_destino, dono_id").eq("id", viagemDaOutraConta.id);
    expect(viagens.data).toEqual([{ nome_destino: "Lisboa", dono_id: outraConta.id }]);
    const atividades = await admin.from("atividade").select("titulo, apagado_em").eq("id", atividadeDaOutraConta.id);
    expect(atividades.data).toEqual([{ titulo: "Pastéis de Belém", apagado_em: null }]);
  }

  describe("texto digitado", () => {
    it.each(ATAQUES)("grava e lê %s exatamente como foi digitado", async (ataque) => {
      const comAtaque = viagem(ataque);
      const turnoOcupado: TurnoBloqueadoEntrada = {
        id: crypto.randomUUID(),
        viagem_id: comAtaque.id,
        data: "2026-12-24",
        turno: "noite",
        motivo: ataque,
      };
      await plano.salvarViagem(comAtaque, [turnoOcupado]);
      await plano.salvarAtividade(atividade(comAtaque.id, ataque));

      const salva = (await plano.listarViagens()).find((gravada) => gravada.id === comAtaque.id);
      expect(salva?.nome_destino).toBe(ataque);
      expect(await plano.listarAtividades(comAtaque.id)).toMatchObject([
        { titulo: ataque, local: ataque, nota: ataque, preco: ataque },
      ]);
      expect(await plano.listarBloqueados(comAtaque.id)).toMatchObject([{ motivo: ataque }]);
      await nadaAlemDoTextoMudou();
    });

    it("procurar por um texto de ataque não traz nada a mais", async () => {
      const { data, error } = await pessoa.cliente.from("viagem").select("id").eq("nome_destino", "x' or 'x'='x");
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });
  });

  describe("campos com tipo (id, data, número, turno), chamando o banco direto", () => {
    const ataque = "' or '1'='1'; drop table public.atividade; --";

    it("recusam texto de ataque no lugar do valor", async () => {
      const turnoOcupado = { id: crypto.randomUUID(), viagem_id: viagemDeControle.id, data: "2026-12-24" };
      const chamadas: { campo: string; funcao: string; argumentos: Record<string, unknown> }[] = [
        { campo: "id da viagem", funcao: "ativar_viagem", argumentos: { id_da_viagem: ataque } },
        { campo: "ids", funcao: "marcar_atividades_apagadas", argumentos: { ids: [ataque], apagada: true } },
        {
          campo: "data da atividade",
          funcao: "salvar_atividades",
          argumentos: { atividades: [{ ...atividade(viagemDeControle.id, "Passeio"), data: ataque }] },
        },
        { campo: "ritmo", funcao: "salvar_viagem", argumentos: { entrada: { ...viagem("Paraty"), ritmo: ataque } } },
        { campo: "turno", funcao: "bloquear_turno", argumentos: { entrada: { ...turnoOcupado, turno: ataque } } },
      ];
      for (const { campo, funcao, argumentos } of chamadas) {
        const { error } = await pessoa.cliente.rpc(funcao, argumentos);
        expect(error?.code, campo).toMatch(VALOR_INVALIDO_PARA_O_TIPO);
      }
      await nadaAlemDoTextoMudou();
    });

    it("nas leituras, uma id com texto de ataque dá erro em vez de trazer o plano de alguém", async () => {
      const erroDeTipo = { codigo: expect.stringMatching(VALOR_INVALIDO_PARA_O_TIPO) };
      await expect(plano.listarAtividades(ataque)).rejects.toMatchObject(erroDeTipo);
      await expect(plano.listarBloqueados(ataque)).rejects.toMatchObject(erroDeTipo);
      await expect(plano.desbloquearTurno(ataque)).rejects.toMatchObject(erroDeTipo);
      await nadaAlemDoTextoMudou();
    });
  });
});
