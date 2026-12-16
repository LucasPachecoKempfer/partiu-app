import { describe, expect, it } from "vitest";
import { rascunhoInicial, temErros, validarFerias } from "@/app/ferias/dados-ferias";
import { MENSAGEM_DO_PROBLEMA } from "@/dominio/periodo";
import { FUSO_PADRAO } from "@/dominio/tipos";
import { viagemEntrada } from "@/esquemas/viagem";
import type { Viagem } from "@/repositorio/tipos";

const VIAGEM_SALVA: Viagem = {
  id: "8c6f7f0e-3b0a-4a51-9a0e-2f8f3f1d2a11",
  nome_destino: "Rio de Janeiro",
  fuso: "America/Sao_Paulo",
  data_inicio: "2026-12-19",
  data_fim: "2027-01-03",
  quem_vai: "familia",
  ritmo: 2,
  gostos: ["praia"],
  ativa: true,
  criado_em: "2026-12-10T12:00:00.000Z",
  atualizado_em: "2026-12-10T12:00:00.000Z",
};

describe("rascunho do formulário de férias", () => {
  it("a viagem salva vira um rascunho que o esquema aceita de volta", () => {
    const rascunho = rascunhoInicial(VIAGEM_SALVA);
    expect(rascunho).not.toHaveProperty("ativa");
    expect(viagemEntrada.safeParse(rascunho).success).toBe(true);
  });

  it("viagem nova começa em branco, no ritmo equilibrado e no fuso padrão", () => {
    const rascunho = rascunhoInicial(null);
    expect(rascunho).toMatchObject({
      destino_id: null,
      nome_destino: "",
      data_inicio: "",
      data_fim: "",
      ritmo: 2,
      fuso: FUSO_PADRAO,
      gostos: [],
    });
    expect(rascunhoInicial(null).id).not.toBe(rascunho.id);
  });
});

describe("validarFerias", () => {
  const preenchido = rascunhoInicial(VIAGEM_SALVA);

  it("sem erros quando está tudo preenchido", () => {
    expect(temErros(validarFerias(preenchido))).toBe(false);
  });

  it("destino só com espaços conta como vazio", () => {
    expect(validarFerias({ ...preenchido, nome_destino: "   " }).destino).toBe("Diga para onde vocês vão.");
  });

  it("mostra a mensagem do problema nas datas", () => {
    const semDatas = validarFerias({ ...preenchido, data_inicio: "", data_fim: "" });
    expect(semDatas.datas).toBe(MENSAGEM_DO_PROBLEMA.faltam);

    const voltaAntes = validarFerias({ ...preenchido, data_fim: "2026-12-01" });
    expect(voltaAntes.datas).toBe(MENSAGEM_DO_PROBLEMA.volta_antes_da_ida);
    expect(temErros(voltaAntes)).toBe(true);
  });
});
