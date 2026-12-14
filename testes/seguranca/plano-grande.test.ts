/**
 * O PostgREST devolve no máximo 1.000 linhas por consulta e corta o resto sem avisar. Uma viagem
 * de um ano passa disso, então as leituras do plano e o "Baixar meus dados" leem em páginas
 * (src/servidor/plano/todas-as-linhas.ts). Este teste monta um plano maior que uma página e confere
 * que nada fica de fora.
 *
 * Roda com `npm run test:seguranca` depois de `npx supabase start`; sem o Supabase, é pulado.
 */
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lerDadosDaConta } from "@/servidor/dados-da-conta";
import { criarRepositorioNoBanco } from "@/servidor/plano/repositorio-no-banco";
import { LINHAS_POR_PAGINA } from "@/servidor/plano/todas-as-linhas";
import { apagarContas, configurado, criarAdmin, criarPessoa, type PessoaDeTeste } from "./apoio";

const TURNOS = ["manha", "tarde", "noite"] as const;

// O maior período que o banco aceita: 366 dias contando a ida e a volta, 1.098 turnos.
const INICIO = "2027-01-01";
const DIAS_DA_VIAGEM = 366;
const TURNOS_OCUPADOS = DIAS_DA_VIAGEM * TURNOS.length;
const ATIVIDADES = LINHAS_POR_PAGINA + 1;

function diaDaViagem(posicao: number): string {
  const dia = new Date(`${INICIO}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + posicao);
  return dia.toISOString().slice(0, 10);
}

function idsDiferentes(linhas: { id: string }[]): number {
  return new Set(linhas.map((linha) => linha.id)).size;
}

describe.skipIf(!configurado)("plano maior que uma página do banco", () => {
  let admin: SupabaseClient;
  let pessoa: PessoaDeTeste;
  const viagemId = randomUUID();

  beforeAll(async () => {
    admin = criarAdmin();
    pessoa = await criarPessoa(admin);
    const fim = diaDaViagem(DIAS_DA_VIAGEM - 1);
    const viagem = { id: viagemId, nome_destino: "Volta ao mundo", data_inicio: INICIO, data_fim: fim, ativa: true };
    expect((await pessoa.cliente.from("viagem").insert(viagem)).error).toBeNull();

    const atividades = Array.from({ length: ATIVIDADES }, (_vazio, posicao) => ({
      id: randomUUID(),
      viagem_id: viagemId,
      titulo: `Programa ${posicao + 1}`,
      duracao: "turno_todo",
    }));
    expect((await pessoa.cliente.from("atividade").insert(atividades)).error).toBeNull();

    const dias = Array.from({ length: DIAS_DA_VIAGEM }, (_vazio, posicao) => diaDaViagem(posicao));
    const turnosOcupados = dias.flatMap((data) =>
      TURNOS.map((turno) => ({ id: randomUUID(), viagem_id: viagemId, data, turno })),
    );
    expect((await pessoa.cliente.from("turno_bloqueado").insert(turnosOcupados)).error).toBeNull();
  });

  afterAll(() => apagarContas(admin, [pessoa]));

  it("o repositório devolve todas as atividades e todos os turnos ocupados, sem repetir", async () => {
    const repositorio = criarRepositorioNoBanco(pessoa.cliente, pessoa.id);

    const atividades = await repositorio.listarAtividades(viagemId);
    expect(atividades).toHaveLength(ATIVIDADES);
    expect(idsDiferentes(atividades)).toBe(ATIVIDADES);

    const bloqueados = await repositorio.listarBloqueados(viagemId);
    expect(bloqueados).toHaveLength(TURNOS_OCUPADOS);
    expect(idsDiferentes(bloqueados)).toBe(TURNOS_OCUPADOS);
  });

  it("a leitura do plano numa ida só, que as telas usam, também traz tudo", async () => {
    const plano = await criarRepositorioNoBanco(pessoa.cliente, pessoa.id).planoAtivo();
    expect(plano?.atividades).toHaveLength(ATIVIDADES);
    expect(plano?.bloqueados).toHaveLength(TURNOS_OCUPADOS);
  });

  it("o arquivo de Baixar meus dados leva o plano inteiro", async () => {
    const [viagem] = (await lerDadosDaConta(pessoa.cliente)).viagens;
    expect(viagem.atividades).toHaveLength(ATIVIDADES);
    expect(viagem.turnos_ocupados).toHaveLength(TURNOS_OCUPADOS);
  });
});
