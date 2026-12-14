/**
 * As ações do plano de verdade (src/servidor/acoes/plano.ts), do jeito que o navegador as chama,
 * contra o Supabase local: o molde acaoProtegida, a posse, o repositório e a RLS são os de produção.
 * O teste só controla de onde o pedido vem (o cabeçalho Origin), quem está na sessão (o cliente do
 * Supabase de cada pessoa) e o limite de pedidos, que tem o próprio teste em limite.test.ts.
 *
 * Cada recusa confere duas coisas: o que a pessoa lê (curto, sem detalhe do banco) e que nada foi
 * gravado. A Ana é a dona do plano; a Bia ataca. Roda com `npm run test:seguranca`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { ViagemEntrada } from "@/esquemas/viagem";
import * as acoes from "@/servidor/acoes/plano";
import { LimiteExcedido } from "@/servidor/seguranca/limite";
import { apagarContas, configurado, criarAdmin, criarAnonimo, criarPessoa, type PessoaDeTeste } from "./apoio";

// No CI só o Supabase e o Redis vêm configurados; a origem esperada é a do site local.
process.env.SITE_URL ??= "http://localhost:3000";
const ORIGEM_DO_SITE = new URL(process.env.SITE_URL).origin;

/** O pedido que o teste está fazendo: de onde vem e com a sessão de quem. */
const pedido = vi.hoisted(() => ({
  origem: "" as string | null,
  cliente: undefined as SupabaseClient | undefined,
  exigirDentroDoLimite: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(pedido.origem ? { origin: pedido.origem } : {}),
}));
vi.mock("@/servidor/supabase", () => ({ clienteSupabase: async () => pedido.cliente }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: pedido.exigirDentroDoLimite,
}));

const NAO_ENCONTRADO = { ok: false, erro: "Não encontrado." };
const DADOS_INVALIDOS = { ok: false, erro: "Dados inválidos." };
const TENTE_DE_NOVO = { ok: false, erro: "Não deu para salvar agora. Tente de novo." };

function novaViagem(nomeDestino: string): ViagemEntrada {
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

function novaAtividade(viagemId: string, titulo: string): AtividadeEntrada {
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

describe.skipIf(!configurado)("as ações do plano, de ponta a ponta", () => {
  let admin: SupabaseClient;
  let ana: PessoaDeTeste;
  let bia: PessoaDeTeste;
  const viagemDaAna = novaViagem("Salvador");
  const atividadeDaAna = novaAtividade(viagemDaAna.id, "Pelourinho");
  const turnoDaAna = { id: crypto.randomUUID(), viagem_id: viagemDaAna.id, data: "2026-12-23", turno: "noite" };

  /** As linhas que existem de verdade, vistas por cima da RLS. */
  async function existe(tabela: "viagem" | "atividade" | "turno_bloqueado", id: string) {
    const { data, error } = await admin.from(tabela).select("id").eq("id", id);
    expect(error).toBeNull();
    return data?.length === 1;
  }

  /** A atividade da Ana como está no banco, para conferir que nada mudou nela. */
  async function atividadeDaAnaNoBanco() {
    const { data } = await admin.from("atividade").select("titulo, estado, apagado_em").eq("id", atividadeDaAna.id);
    return data?.[0];
  }

  beforeAll(async () => {
    admin = criarAdmin();
    [ana, bia] = await Promise.all([criarPessoa(admin), criarPessoa(admin)]);
    expect((await ana.cliente.from("viagem").insert({ ...viagemDaAna, ativa: true })).error).toBeNull();
    expect((await ana.cliente.from("atividade").insert(atividadeDaAna)).error).toBeNull();
    expect((await ana.cliente.from("turno_bloqueado").insert(turnoDaAna)).error).toBeNull();
  });

  afterAll(() => apagarContas(admin, [ana, bia]));

  beforeEach(() => {
    // Por padrão o pedido é da Bia, vem do próprio site e está dentro do limite.
    pedido.origem = ORIGEM_DO_SITE;
    pedido.cliente = bia.cliente;
    pedido.exigirDentroDoLimite.mockResolvedValue(undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("antes de chegar ao banco", () => {
    it("um pedido de outro site, ou sem origem, é recusado e nada é gravado", async () => {
      for (const origem of ["https://site-do-ataque.example", null]) {
        pedido.origem = origem;
        const viagem = novaViagem("Recife");
        await expect(acoes.salvarViagem({ viagem })).resolves.toEqual(TENTE_DE_NOVO);
        expect(await existe("viagem", viagem.id)).toBe(false);
      }
    });

    it("sem sessão, a ação diz que a sessão terminou e nada é gravado", async () => {
      pedido.cliente = criarAnonimo();
      const viagem = novaViagem("Recife");
      await expect(acoes.salvarViagem({ viagem })).resolves.toEqual({
        ok: false,
        erro: "Sua sessão terminou. Entre de novo.",
        motivo: "sem_sessao",
      });
      expect(await existe("viagem", viagem.id)).toBe(false);
    });

    it("com o limite estourado, a ação pede para esperar e nada é gravado", async () => {
      pedido.exigirDentroDoLimite.mockRejectedValue(new LimiteExcedido(false));
      const viagem = novaViagem("Recife");
      const resultado = await acoes.salvarViagem({ viagem });
      expect(resultado).toMatchObject({ ok: false, motivo: "limite" });
      expect(await existe("viagem", viagem.id)).toBe(false);
      // O limite é contado pela pessoa da sessão, e as gravações têm o limite delas.
      expect(pedido.exigirDentroDoLimite).toHaveBeenCalledWith(bia.cliente, "gravacao", bia.id);
    });

    it("um dono ou uma viagem ativa forjados no corpo do pedido são recusados pelo Zod", async () => {
      const comDono = { ...novaViagem("Recife"), dono_id: ana.id };
      const jaAtiva = { ...novaViagem("Recife"), ativa: true };
      await expect(acoes.salvarViagem({ viagem: comDono })).resolves.toEqual(DADOS_INVALIDOS);
      await expect(acoes.salvarViagem({ viagem: jaAtiva })).resolves.toEqual(DADOS_INVALIDOS);
      await expect(acoes.salvarViagem({ viagem: novaViagem("Recife"), dono_id: ana.id })).resolves.toEqual(
        DADOS_INVALIDOS,
      );
      expect(await existe("viagem", comDono.id)).toBe(false);
      expect(await existe("viagem", jaAtiva.id)).toBe(false);
    });

    it("uma lista maior que o teto do pedido é recusada inteira", async () => {
      const viagem = novaViagem("Recife");
      expect((await acoes.salvarViagem({ viagem })).ok).toBe(true);
      const demais = Array.from({ length: 401 }, () => novaAtividade(viagem.id, "Praia"));
      await expect(acoes.salvarAtividades(demais)).resolves.toEqual(DADOS_INVALIDOS);
      expect(await existe("atividade", demais[0].id)).toBe(false);
    });
  });

  describe("o dono vem da sessão", () => {
    it("a viagem salva fica com quem está na sessão, e a leitura devolve só o plano dela", async () => {
      const viagem = novaViagem("Florianópolis");
      expect((await acoes.salvarViagem({ viagem })).ok).toBe(true);
      expect((await acoes.ativarViagem(viagem.id)).ok).toBe(true);

      const { data } = await admin.from("viagem").select("dono_id").eq("id", viagem.id);
      expect(data).toEqual([{ dono_id: bia.id }]);

      const plano = await acoes.lerPlanoAtivo();
      expect(plano).toMatchObject({ ok: true, dados: { viagem: { id: viagem.id } } });
      const viagens = await acoes.lerViagens();
      expect(viagens.ok && viagens.dados.map((cadaViagem) => cadaViagem.id)).not.toContain(viagemDaAna.id);
    });
  });

  describe("o plano de outra pessoa", () => {
    it("ler pela id da viagem dela responde como se ela não existisse", async () => {
      await expect(acoes.lerAtividades(viagemDaAna.id)).resolves.toEqual(NAO_ENCONTRADO);
      await expect(acoes.lerBloqueados(viagemDaAna.id)).resolves.toEqual(NAO_ENCONTRADO);
      // Uma id que não existe recebe a mesma resposta: não dá para descobrir quais existem.
      await expect(acoes.lerAtividades(crypto.randomUUID())).resolves.toEqual(NAO_ENCONTRADO);
    });

    it("ativar a viagem dela é recusado, e ela continua ativa para a dona", async () => {
      await expect(acoes.ativarViagem(viagemDaAna.id)).resolves.toEqual(NAO_ENCONTRADO);
      const { data } = await admin.from("viagem").select("ativa").eq("id", viagemDaAna.id);
      expect(data).toEqual([{ ativa: true }]);
    });

    it("pôr atividade ou turno ocupado na viagem dela é recusado, mesmo misturado com a própria", async () => {
      const viagemDaBia = novaViagem("Maceió");
      expect((await acoes.salvarViagem({ viagem: viagemDaBia })).ok).toBe(true);
      const daBia = novaAtividade(viagemDaBia.id, "Praia do Francês");
      const intrusa = novaAtividade(viagemDaAna.id, "Intrusa");

      await expect(acoes.salvarAtividades([daBia, intrusa])).resolves.toEqual(NAO_ENCONTRADO);
      expect(await existe("atividade", daBia.id)).toBe(false);
      expect(await existe("atividade", intrusa.id)).toBe(false);

      const turno = { id: crypto.randomUUID(), viagem_id: viagemDaAna.id, data: "2026-12-24", turno: "manha" };
      await expect(acoes.bloquearTurno(turno)).resolves.toEqual(NAO_ENCONTRADO);
      expect(await existe("turno_bloqueado", turno.id)).toBe(false);
    });

    it("regravar a viagem dela pela id falha sem contar por quê, e a viagem fica como estava", async () => {
      const tomada = { ...viagemDaAna, nome_destino: "Tomada pela Bia" };
      await expect(acoes.salvarViagem({ viagem: tomada })).resolves.toEqual(TENTE_DE_NOVO);
      const { data } = await admin.from("viagem").select("nome_destino, dono_id").eq("id", viagemDaAna.id);
      expect(data).toEqual([{ nome_destino: "Salvador", dono_id: ana.id }]);
      // O detalhe do banco vai só para o log do servidor.
      expect(vi.mocked(console.error)).toHaveBeenCalledWith("Erro em ação de servidor", expect.stringContaining("ErroNoBanco"));
    });

    it("apagar, marcar ou desbloquear pela id dela não muda nada no plano dela", async () => {
      expect((await acoes.apagarAtividades([atividadeDaAna.id])).ok).toBe(false);
      await acoes.marcarFicouParaTras([atividadeDaAna.id]);
      await acoes.desfazerApagar([atividadeDaAna.id]);
      await acoes.desbloquearTurno(turnoDaAna.id);

      expect(await atividadeDaAnaNoBanco()).toEqual({ titulo: "Pelourinho", estado: "planejada", apagado_em: null });
      expect(await existe("turno_bloqueado", turnoDaAna.id)).toBe(true);
    });
  });
});
