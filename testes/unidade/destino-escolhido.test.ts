import { describe, expect, it } from "vitest";
import { rascunhoInicial } from "@/app/ferias/dados-ferias";
import { destinoEscolhido } from "@/app/ferias/destino-escolhido";
import { RIO_DE_JANEIRO } from "@/catalogo/destinos/rio-de-janeiro";
import { SALVADOR } from "@/catalogo/destinos/salvador";
import { FUSO_PADRAO } from "@/dominio/tipos";
import { viagemEntrada } from "@/esquemas/viagem";
import type { Viagem } from "@/repositorio/tipos";

const VIAGEM_SALVA: Viagem = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  destino_id: RIO_DE_JANEIRO.id,
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  quem_vai: "familia",
  ritmo: 2,
  gostos: ["praia"],
  ativa: true,
  criado_em: "2026-12-01T10:00:00Z",
  atualizado_em: "2026-12-01T10:00:00Z",
};

describe("destino escolhido na tela Destinos", () => {
  it("um destino do catálogo traz o id, o nome e o fuso", () => {
    expect(destinoEscolhido({ destino: "salvador" })).toEqual({
      destino_id: SALVADOR.id,
      nome_destino: "Salvador",
      fuso: "America/Bahia",
    });
  });

  it("um nome fora do catálogo vem sem id e sem fuso, sem espaços nas pontas", () => {
    expect(destinoEscolhido({ nome: "  Ubatuba " })).toEqual({ destino_id: null, nome_destino: "Ubatuba" });
  });

  it("o catálogo ganha do nome quando vêm os dois", () => {
    expect(destinoEscolhido({ destino: "natal", nome: "Outro" })?.nome_destino).toBe("Natal");
  });

  it("ignora endereço mexido à mão: slug que não existe, nome vazio, longo demais ou repetido", () => {
    expect(destinoEscolhido({ destino: "atlantida" })).toBeNull();
    expect(destinoEscolhido({ nome: "   " })).toBeNull();
    expect(destinoEscolhido({ nome: "a".repeat(121) })).toBeNull();
    expect(destinoEscolhido({ nome: ["Rio", "Natal"] })).toBeNull();
    expect(destinoEscolhido({})).toBeNull();
  });

  it("entra por cima da viagem salva, sem mexer nas datas nem no resto", () => {
    const rascunho = rascunhoInicial(VIAGEM_SALVA, {
      destino_id: SALVADOR.id,
      nome_destino: "Salvador",
      fuso: "America/Bahia",
    });
    expect(rascunho).toMatchObject({
      id: VIAGEM_SALVA.id,
      destino_id: SALVADOR.id,
      nome_destino: "Salvador",
      fuso: "America/Bahia",
      data_inicio: "2026-12-19",
      gostos: ["praia"],
    });
    expect(viagemEntrada.safeParse(rascunho).success).toBe(true);
  });

  it("nome livre mantém o fuso que já estava", () => {
    expect(rascunhoInicial(null, { destino_id: null, nome_destino: "Ubatuba" })).toMatchObject({
      nome_destino: "Ubatuba",
      fuso: FUSO_PADRAO,
    });
  });

  it("nome livre desliga a viagem do destino do catálogo que ela tinha", () => {
    const rascunho = rascunhoInicial(VIAGEM_SALVA, { destino_id: null, nome_destino: "Niterói" });
    expect(rascunho).toMatchObject({ destino_id: null, nome_destino: "Niterói", fuso: "America/Sao_Paulo" });
  });
});
