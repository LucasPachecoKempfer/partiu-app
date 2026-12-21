import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CotaDaIaEsgotada,
  CotaDaIaSemResposta,
  exigirCotaDaIaDoSite,
  exigirDentroDoLimite,
  LimiteExcedido,
} from "@/servidor/seguranca/limite";

// O limitador do Upstash e o Redis de mentira: o teste com o Redis de verdade é testes/seguranca/limite.test.ts.
const falsos = vi.hoisted(() => ({ limit: vi.fn(), set: vi.fn() }));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow() {
      return {};
    }
    limit = falsos.limit;
  },
}));
vi.mock("@/servidor/redis", () => ({ redis: () => ({ set: falsos.set }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("o limite de pedidos quando o Redis não ajuda", () => {
  it("o Redis sem resposta deixa o pedido passar, e isso vai para o log", async () => {
    falsos.limit.mockResolvedValue({ success: true, reset: Date.now(), reason: "timeout" });
    await expect(exigirDentroDoLimite("gravacao", "id-da-bia")).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith("Limite de pedidos sem resposta do Redis: o pedido passou.", "gravacao");
  });

  it("um pedido dentro do limite não vai para o log", async () => {
    falsos.limit.mockResolvedValue({ success: true, reset: Date.now() });
    await exigirDentroDoLimite("gravacao", "id-da-bia");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("se a marcação da recusa falhar, a recusa continua valendo, só fora do registro de acesso", async () => {
    falsos.limit.mockResolvedValue({ success: false, reset: Date.now() + 60_000 });
    falsos.set.mockRejectedValue(new TypeError("fetch failed"));
    const recusa = exigirDentroDoLimite("login", "203.0.113.7");
    await expect(recusa).rejects.toBeInstanceOf(LimiteExcedido);
    await expect(recusa).rejects.toMatchObject({ primeiraRecusaDaJanela: false });
  });

  it("a primeira recusa da janela vai para o registro, e as seguintes não", async () => {
    falsos.limit.mockResolvedValue({ success: false, reset: Date.now() + 60_000 });
    falsos.set.mockResolvedValueOnce("OK").mockResolvedValueOnce(null);
    await expect(exigirDentroDoLimite("login", "203.0.113.7")).rejects.toMatchObject({ primeiraRecusaDaJanela: true });
    await expect(exigirDentroDoLimite("login", "203.0.113.7")).rejects.toMatchObject({ primeiraRecusaDaJanela: false });
  });
});

describe("a cota grátis da IA do site inteiro", () => {
  it("com cota, o pedido segue", async () => {
    falsos.limit.mockResolvedValue({ success: true, reset: Date.now() });
    await expect(exigirCotaDaIaDoSite()).resolves.toBeUndefined();
  });

  it("sem cota, o pedido não vai para a IA", async () => {
    falsos.limit.mockResolvedValue({ success: false, reset: Date.now() + 60_000 });
    await expect(exigirCotaDaIaDoSite()).rejects.toBeInstanceOf(CotaDaIaEsgotada);
  });

  it("ao contrário dos outros limites, o Redis sem resposta fecha: sem saber o gasto, nada vai para a IA", async () => {
    falsos.limit.mockResolvedValue({ success: true, reset: Date.now(), reason: "timeout" });
    // Outro erro, e não CotaDaIaEsgotada: a cota pode não ter acabado, e a pessoa não deve ler isso.
    await expect(exigirCotaDaIaDoSite()).rejects.toBeInstanceOf(CotaDaIaSemResposta);
    expect(console.error).toHaveBeenCalledWith("Cota da IA sem resposta do Redis: o pedido não foi para a IA.");
  });
});
