import type { PostgrestError } from "@supabase/supabase-js";
import { AuthApiError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ErroNoBanco } from "@/servidor/plano/erro-no-banco";
import { descreverErro, descreverRecusaDaValidacao, OrigemRecusada } from "@/servidor/seguranca/descrever-erro";

describe("o que vai para o log do servidor", () => {
  it("do banco, o código e a regra que barrou, sem os valores da linha", () => {
    const erro = new ErroNoBanco({
      message: "A data precisa estar dentro da viagem.",
      code: "P0001",
      details: "Failing row contains (Museu do Amanhã)",
      hint: "",
    } as PostgrestError);
    expect(descreverErro(erro)).toBe("ErroNoBanco: P0001 A data precisa estar dentro da viagem.");
  });

  it("do Supabase Auth, só o código: a mensagem pode trazer o e-mail digitado", () => {
    const erro = new AuthApiError("Email bia@exemplo.com is invalid", 400, "email_address_invalid");
    const descricao = descreverErro(erro);
    expect(descricao).toBe("AuthApiError email_address_invalid");
    expect(descricao).not.toContain("bia@");
  });

  it("de um erro qualquer, só o tipo", () => {
    expect(descreverErro(new TypeError("Cannot read bia@exemplo.com"))).toBe("TypeError");
    expect(descreverErro("texto solto")).toBe("desconhecido");
  });

  it("do Redis, da origem recusada e do ambiente, a mensagem, que diz o que está errado", () => {
    const doRedis = Object.assign(new Error("WRONGPASS invalid or missing auth token"), { name: "UpstashError" });
    expect(descreverErro(doRedis)).toBe("UpstashError: WRONGPASS invalid or missing auth token");
    expect(descreverErro(new OrigemRecusada(null))).toBe("OrigemRecusada: origem ausente");
    const doAmbiente = new Error("Variáveis de ambiente ausentes ou inválidas: SITE_URL. Veja .env.example.");
    expect(descreverErro(doAmbiente)).toContain("SITE_URL");
  });

  it("um texto enorme é cortado", () => {
    expect(descreverErro(new OrigemRecusada(`https://${"a".repeat(1000)}`)).length).toBeLessThanOrEqual(300);
  });

  it("da validação, o campo e o problema, nunca o valor", () => {
    const esquema = z.object({ atividades: z.array(z.object({ titulo: z.string().max(5) })) }).strict();
    const recusa = esquema.safeParse({ atividades: [{ titulo: "Museu do Amanhã" }], dono_id: "id-da-ana" });
    if (recusa.success) throw new Error("deveria recusar");
    const descricao = descreverRecusaDaValidacao(recusa.error);
    expect(descricao).toContain("atividades.0.titulo too_big");
    expect(descricao).toContain("(entrada) unrecognized_keys");
    expect(descricao).not.toMatch(/Museu|id-da-ana|dono_id/);
  });
});
