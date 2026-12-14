import { describe, expect, it } from "vitest";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { planoDoNavegador, type ViagemDoNavegador } from "@/esquemas/plano-do-navegador";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { dividirEmPartes, TAMANHO_MAXIMO_DA_PARTE } from "@/repositorio/migracao/partes-do-plano";

function viagem(nomeDestino: string): ViagemEntrada {
  return {
    id: crypto.randomUUID(),
    nome_destino: nomeDestino,
    fuso: "America/Sao_Paulo",
    data_inicio: "2026-01-01",
    data_fim: "2026-12-31",
    ritmo: 3,
    gostos: [],
  };
}

function atividades(viagemId: string, quantas: number): AtividadeEntrada[] {
  return Array.from({ length: quantas }, (_vazio, posicao) => ({
    id: crypto.randomUUID(),
    viagem_id: viagemId,
    titulo: `Passeio ${posicao}`,
    data: "2026-03-10",
    turno: "tarde",
    duracao: "rapidinho",
    prioridade: "normal",
    ao_ar_livre: false,
    data_fixa: false,
    ordem: posicao,
    estado: "planejada",
    nota: "Levar protetor solar, água e o ingresso impresso.",
  }));
}

function comTudo(nomeDestino: string, quantas: number): ViagemDoNavegador {
  const destino = viagem(nomeDestino);
  return {
    viagem: destino,
    atividades: atividades(destino.id, quantas),
    bloqueios: [{ id: crypto.randomUUID(), viagem_id: destino.id, data: "2026-03-11", turno: "noite", motivo: "Show" }],
  };
}

function bytes(valor: unknown): number {
  return new TextEncoder().encode(JSON.stringify(valor)).length;
}

describe("dividir o plano do navegador em partes", () => {
  it("um plano que cabe vai numa parte só, igual", () => {
    const plano = [comTudo("Rio de Janeiro", 3), comTudo("Ouro Preto", 2)];
    expect(dividirEmPartes(plano)).toEqual([plano]);
  });

  describe("um ano inteiro cheio, maior que 1 MB", () => {
    const anoCheio = comTudo("Volta ao mundo", 3 * 3 * 365);
    const outra = comTudo("Ouro Preto", 10);
    const partes = dividirEmPartes([anoCheio, outra]);

    it("passa de 1 MB inteiro, e cada parte fica abaixo do teto", () => {
      expect(bytes([anoCheio, outra])).toBeGreaterThan(1_000_000);
      expect(partes.length).toBeGreaterThan(1);
      for (const parte of partes) expect(bytes(parte)).toBeLessThanOrEqual(TAMANHO_MAXIMO_DA_PARTE);
    });

    it("todas as atividades chegam, na ordem, e a viagem ativa vem primeiro", () => {
      const daViagem = (id: string) =>
        partes.flatMap((parte) => parte.filter((item) => item.viagem.id === id).flatMap((item) => item.atividades));
      expect(daViagem(anoCheio.viagem.id)).toEqual(anoCheio.atividades);
      expect(daViagem(outra.viagem.id)).toEqual(outra.atividades);
      expect(partes[0][0].viagem).toEqual(anoCheio.viagem);
    });

    it("os turnos ocupados vão só no primeiro pedaço de cada viagem", () => {
      const pedacos = partes.flat().filter((item) => item.viagem.id === anoCheio.viagem.id);
      expect(pedacos[0].bloqueios).toEqual(anoCheio.bloqueios);
      for (const continuacao of pedacos.slice(1)) expect(continuacao.bloqueios).toEqual([]);
    });

    it("cada parte passa pelo esquema que o servidor confere", () => {
      for (const parte of partes) expect(planoDoNavegador.safeParse(parte).success).toBe(true);
    });
  });
});
