/**
 * Do jeito que o Supabase devolve para o jeito que as telas usam (src/servidor/plano/linhas.ts).
 * O que importa: as telas gravam de volta o que leram, e os esquemas .strict() recusam campo a mais.
 */
import { describe, expect, it } from "vitest";
import { atividadeEntrada } from "@/esquemas/atividade";
import { turnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { viagemEntrada } from "@/esquemas/viagem";
import type { Atividade, TurnoBloqueado, Viagem } from "@/repositorio/tipos";
import { paraAtividade, paraBloqueio, paraViagem } from "@/servidor/plano/linhas";

const VIAGEM_NO_BANCO = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  dono_id: "1d2e3f40-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
  destino_id: null,
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  quem_vai: "casal",
  ritmo: 2,
  gostos: ["praia", "comer_bem"],
  ativa: true,
  criado_em: "2026-12-13T12:00:00.123456+00:00",
  atualizado_em: "2026-12-13T12:00:00.123456+00:00",
} as unknown as Viagem;

const ATIVIDADE_NO_BANCO = {
  id: "5a0c1e2f-7d4b-4c8e-9f1a-6b3d2e4f5a66",
  viagem_id: VIAGEM_NO_BANCO.id,
  titulo: "Almoço no Bar Urca",
  data: "2026-12-22",
  turno: "tarde",
  turno_preferido: null,
  duracao: "rapidinho",
  horario: "13:30:00",
  local: "Urca",
  nota: null,
  categoria: "comida_festa",
  prioridade: "normal",
  ao_ar_livre: false,
  data_fixa: false,
  serie_id: null,
  preco: null,
  ordem: 0,
  estado: "planejada",
  origem: "manual",
  sugestao_id: null,
  feita_em: null,
  criado_em: "2026-12-13T12:00:00.123456+00:00",
  atualizado_em: "2026-12-13T12:00:00.123456+00:00",
  apagado_em: null,
} as unknown as Atividade;

const BLOQUEIO_NO_BANCO = {
  id: "0b5c7e5e-8a52-4d4f-a2a2-1f4a2c3b4d5e",
  viagem_id: VIAGEM_NO_BANCO.id,
  data: "2026-12-24",
  turno: "noite",
  motivo: "Ceia",
  criado_em: "2026-12-13T12:00:00.123456+00:00",
} as unknown as TurnoBloqueado;

describe("linhas do banco", () => {
  it("o horário perde os segundos que o Postgres acrescenta", () => {
    expect(paraAtividade(ATIVIDADE_NO_BANCO).horario).toBe("13:30");
    expect(paraAtividade({ ...ATIVIDADE_NO_BANCO, horario: null }).horario).toBeNull();
  });

  it("o que o banco guarda só para ele não chega às telas", () => {
    expect(paraViagem(VIAGEM_NO_BANCO)).not.toHaveProperty("dono_id");
    expect(paraBloqueio(BLOQUEIO_NO_BANCO)).not.toHaveProperty("criado_em");
  });

  it("o destino do catálogo chega às telas, e o vazio vem como null", () => {
    const destinoId = "0f5c3a59-6a51-4c3e-9d1e-6c2b8a7f4e10";
    expect(paraViagem({ ...VIAGEM_NO_BANCO, destino_id: destinoId }).destino_id).toBe(destinoId);
    expect(paraViagem(VIAGEM_NO_BANCO).destino_id).toBeNull();
  });

  it("a origem da atividade e o programa de onde ela veio chegam às telas", () => {
    const programaId = "6a4b2c1d-3e5f-4a7b-8c9d-0e1f2a3b4c5d";
    const doRascunho = { ...ATIVIDADE_NO_BANCO, origem: "rascunho", sugestao_id: programaId } as Atividade;
    expect(paraAtividade(doRascunho)).toMatchObject({ origem: "rascunho", sugestao_id: programaId });
    expect(paraAtividade(ATIVIDADE_NO_BANCO)).toMatchObject({ origem: "manual", sugestao_id: null });
  });

  describe("o que as telas leram passa de novo pelo esquema de gravação", () => {
    it("a viagem", () => {
      const { ativa, criado_em, atualizado_em, ...entrada } = paraViagem(VIAGEM_NO_BANCO);
      expect(() => viagemEntrada.parse(entrada)).not.toThrow();
    });

    it("a atividade", () => {
      const { feita_em, criado_em, atualizado_em, apagado_em, ...entrada } = paraAtividade(ATIVIDADE_NO_BANCO);
      expect(() => atividadeEntrada.parse(entrada)).not.toThrow();
    });

    it("o turno ocupado", () => {
      expect(() => turnoBloqueadoEntrada.parse(paraBloqueio(BLOQUEIO_NO_BANCO))).not.toThrow();
    });
  });
});
