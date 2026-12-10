import { describe, expect, it } from "vitest";
import { atividadeEntrada } from "@/esquemas/atividade";
import { viagemEntrada } from "@/esquemas/viagem";

const viagem = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  ritmo: 2,
};

describe("viagemEntrada", () => {
  it("aceita uma viagem válida", () => {
    expect(viagemEntrada.safeParse(viagem).success).toBe(true);
  });

  it("recusa dono_id vindo do navegador", () => {
    const r = viagemEntrada.safeParse({ ...viagem, dono_id: "00000000-0000-4000-8000-000000000000" });
    expect(r.success).toBe(false);
  });

  it("recusa volta antes da ida", () => {
    expect(viagemEntrada.safeParse({ ...viagem, data_fim: "2026-12-01" }).success).toBe(false);
  });

  it("recusa fuso inventado", () => {
    expect(viagemEntrada.safeParse({ ...viagem, fuso: "Lua/Base" }).success).toBe(false);
  });
});

describe("atividadeEntrada", () => {
  const atividade = {
    id: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
    viagem_id: viagem.id,
    titulo: "Almoço no Bar Urca",
    data: "2026-12-22",
    turno: "tarde",
    duracao: "rapidinho",
  };

  it("aceita e preenche os padrões", () => {
    const r = atividadeEntrada.parse(atividade);
    expect(r.estado).toBe("planejada");
    expect(r.prioridade).toBe("normal");
  });

  it("mantém o texto como texto (o React escapa na tela)", () => {
    const r = atividadeEntrada.parse({ ...atividade, titulo: "<script>alert(1)</script>" });
    expect(r.titulo).toBe("<script>alert(1)</script>");
  });

  it("recusa dia todo com turno", () => {
    expect(atividadeEntrada.safeParse({ ...atividade, duracao: "dia_todo" }).success).toBe(false);
  });

  it("recusa título gigante", () => {
    expect(atividadeEntrada.safeParse({ ...atividade, titulo: "a".repeat(500) }).success).toBe(false);
  });
});
