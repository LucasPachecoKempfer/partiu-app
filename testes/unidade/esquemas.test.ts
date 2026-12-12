import { describe, expect, it } from "vitest";
import { MENSAGEM_DO_PROBLEMA } from "@/dominio/periodo";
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
    const resultado = viagemEntrada.safeParse({ ...viagem, dono_id: "00000000-0000-4000-8000-000000000000" });
    expect(resultado.success).toBe(false);
  });

  it("recusa volta antes da ida", () => {
    expect(viagemEntrada.safeParse({ ...viagem, data_fim: "2026-12-01" }).success).toBe(false);
  });

  it("recusa viagem longa demais (ano digitado errado)", () => {
    expect(viagemEntrada.safeParse({ ...viagem, data_fim: "2062-01-03" }).success).toBe(false);
  });

  it("ano fora da faixa na ida aponta para a ida, com a mesma mensagem da tela", () => {
    const resultado = viagemEntrada.safeParse({ ...viagem, data_inicio: "1999-12-30" });
    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues).toEqual([
      expect.objectContaining({ path: ["data_inicio"], message: MENSAGEM_DO_PROBLEMA.fora_do_alcance }),
    ]);
  });

  it("ano fora da faixa na volta aponta para a volta", () => {
    const resultado = viagemEntrada.safeParse({ ...viagem, data_inicio: "2100-12-30", data_fim: "2101-01-02" });
    expect(resultado.error?.issues.map((problema) => problema.path)).toEqual([["data_fim"]]);
  });

  it("as duas datas fora da faixa: um erro em cada", () => {
    const resultado = viagemEntrada.safeParse({ ...viagem, data_inicio: "1999-12-30", data_fim: "2101-01-02" });
    expect(resultado.error?.issues.map((problema) => problema.path)).toEqual([["data_inicio"], ["data_fim"]]);
  });

  it("volta antes da ida aponta para a volta", () => {
    const resultado = viagemEntrada.safeParse({ ...viagem, data_fim: "2026-12-01" });
    expect(resultado.error?.issues.map((problema) => problema.path)).toEqual([["data_fim"]]);
  });

  it("data vazia dá um erro só, no próprio campo", () => {
    const resultado = viagemEntrada.safeParse({ ...viagem, data_inicio: "" });
    expect(resultado.error?.issues.map((problema) => problema.path)).toEqual([["data_inicio"]]);
  });

  it("gostos vão pela chave, não pelo rótulo da tela", () => {
    expect(viagemEntrada.safeParse({ ...viagem, gostos: ["praia", "comer_bem"] }).success).toBe(true);
    expect(viagemEntrada.safeParse({ ...viagem, gostos: ["Comer bem"] }).success).toBe(false);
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
    const preenchida = atividadeEntrada.parse(atividade);
    expect(preenchida.estado).toBe("planejada");
    expect(preenchida.prioridade).toBe("normal");
  });

  it("mantém o texto como texto (o React escapa na tela)", () => {
    const lida = atividadeEntrada.parse({ ...atividade, titulo: "<script>alert(1)</script>" });
    expect(lida.titulo).toBe("<script>alert(1)</script>");
  });

  it("recusa dia todo com turno", () => {
    expect(atividadeEntrada.safeParse({ ...atividade, duracao: "dia_todo" }).success).toBe(false);
  });

  it("recusa título gigante", () => {
    expect(atividadeEntrada.safeParse({ ...atividade, titulo: "a".repeat(500) }).success).toBe(false);
  });
});
