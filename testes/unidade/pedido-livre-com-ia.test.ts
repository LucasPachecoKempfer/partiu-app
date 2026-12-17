import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { filtroOuMotivo } from "@/app/assistente/perguntar-a-ia";
import { entenderPedidoLivre } from "@/servidor/acoes/assistente";
import { CotaDaIaEsgotada, LimiteExcedido } from "@/servidor/seguranca/limite";
import { TERCA_DEZ_HORAS, VIAGEM } from "../apoio/assistente";

// A ação dos pedidos livres sem Supabase, Redis nem Groq de verdade: o Groq é o fetch de mentira.
const falsos = vi.hoisted(() => ({
  getClaims: vi.fn(),
  exigirMesmaOrigem: vi.fn(),
  exigirDentroDoLimite: vi.fn(),
  exigirCotaDaIaDoSite: vi.fn(),
  viagemAtiva: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/servidor/supabase", () => ({ clienteSupabase: async () => ({ auth: { getClaims: falsos.getClaims } }) }));
vi.mock("@/servidor/seguranca/origem", () => ({ exigirMesmaOrigem: falsos.exigirMesmaOrigem }));
vi.mock("@/servidor/seguranca/registro-de-acesso", () => ({
  exigirDentroDoLimiteComRegistro: falsos.exigirDentroDoLimite,
}));
vi.mock("@/servidor/plano/repositorio-no-banco", () => ({
  criarRepositorioNoBanco: () => ({ viagemAtiva: falsos.viagemAtiva }),
}));
vi.mock("@/servidor/seguranca/limite", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/servidor/seguranca/limite")>()),
  exigirCotaDaIaDoSite: falsos.exigirCotaDaIaDoSite,
}));

const CHAVE = "gsk_chave-de-mentira-dos-testes";
const VIAGEM_DA_BIA = { ...VIAGEM, id: "viagem-da-bia", destino_id: null, nome_destino: "Rio de Janeiro" };

/** O corpo que o Groq devolve, no formato de chat compatível com o da OpenAI. */
function groqResponde(conteudo: unknown, status = 200) {
  const corpo = { choices: [{ message: { content: typeof conteudo === "string" ? conteudo : JSON.stringify(conteudo) } }] };
  falsos.fetch.mockResolvedValue(new Response(JSON.stringify(corpo), { status }));
}

const SAMBA_NO_SABADO = { dias: ["2026-12-26"], turno: "noite", tipo: "vida_noturna", preco: "tanto_faz", programa: "nenhum" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(TERCA_DEZ_HORAS);
  vi.stubEnv("GROQ_API_KEY", CHAVE);
  vi.stubGlobal("fetch", falsos.fetch);
  vi.spyOn(console, "error").mockImplementation(() => {});
  falsos.getClaims.mockResolvedValue({ data: { claims: { sub: "id-da-bia" } }, error: null });
  falsos.viagemAtiva.mockResolvedValue(VIAGEM_DA_BIA);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("a frase só vai para a IA depois de todas as conferências", () => {
  it("sem sessão, não chama a IA", async () => {
    falsos.getClaims.mockResolvedValue({ data: null, error: null });
    await expect(entenderPedidoLivre({ frase: "um lugar para ver o pôr do sol" })).resolves.toMatchObject({
      ok: false,
      motivo: "sem_sessao",
    });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });

  it("com os pedidos do dia da pessoa gastos, não chama a IA", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new LimiteExcedido(true));
    await expect(entenderPedidoLivre({ frase: "um lugar para ver o pôr do sol" })).resolves.toMatchObject({
      ok: false,
      motivo: "limite",
    });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });

  it("com o Redis fora do ar, não chama a IA", async () => {
    falsos.exigirDentroDoLimite.mockRejectedValue(new TypeError("fetch failed"));
    await expect(entenderPedidoLivre({ frase: "um lugar para ver o pôr do sol" })).resolves.toMatchObject({ ok: false });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });

  it("com a cota do site gasta, não chama a IA e avisa", async () => {
    falsos.exigirCotaDaIaDoSite.mockRejectedValue(new CotaDaIaEsgotada());
    await expect(entenderPedidoLivre({ frase: "um lugar para ver o pôr do sol" })).resolves.toEqual({
      ok: true,
      dados: { tipo: "cota_esgotada" },
    });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });

  it("sem a chave da IA no servidor, não chama a IA", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    await expect(entenderPedidoLivre({ frase: "um lugar para ver o pôr do sol" })).resolves.toEqual({
      ok: true,
      dados: { tipo: "nao_entendi" },
    });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });

  it("uma frase grande demais ou com campo a mais é recusada antes", async () => {
    await expect(entenderPedidoLivre({ frase: "a".repeat(201) })).resolves.toMatchObject({ ok: false });
    await expect(entenderPedidoLivre({ frase: "museu", usuario: "outra-pessoa" })).resolves.toMatchObject({ ok: false });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });
});

describe("o que vai para a IA e o que volta dela", () => {
  it("vai só a frase e os valores aceitos; volta o filtro dos botões", async () => {
    groqResponde(SAMBA_NO_SABADO);
    const resultado = await entenderPedidoLivre({ frase: "um sambinha no sábado de noite" });
    expect(resultado).toEqual({
      ok: true,
      dados: {
        tipo: "entendido",
        filtro: { dias: ["2026-12-26"], turno: "noite", categoria: "comida_festa", gosto: "vida_noturna", preco: null, programaId: null },
      },
    });

    const [endereco, pedido] = falsos.fetch.mock.calls[0] as [string, RequestInit];
    expect(endereco).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(new Headers(pedido.headers).get("Authorization")).toBe(`Bearer ${CHAVE}`);
    const corpo = String(pedido.body);
    expect(corpo).toContain("um sambinha no sábado de noite");
    expect(corpo).not.toContain("id-da-bia");
    expect(corpo).not.toContain("viagem-da-bia");
    expect(corpo).not.toContain(CHAVE);
  });

  it.each([
    ["um campo a mais", { ...SAMBA_NO_SABADO, endereco: "Rua Inventada, 10" }],
    ["um dia fora das férias", { ...SAMBA_NO_SABADO, dias: ["2027-02-14"] }],
    ["um programa inventado", { ...SAMBA_NO_SABADO, programa: "Bar Secreto do Zé" }],
    ["texto enorme no lugar de um valor", { ...SAMBA_NO_SABADO, turno: "noite ".repeat(500) }],
    ["algo que não é JSON", "Claro! Aqui estão algumas sugestões de bares no Rio..."],
  ])("com %s, responde que não entendeu", async (_caso, conteudo) => {
    groqResponde(conteudo);
    await expect(entenderPedidoLivre({ frase: "um sambinha no sábado de noite" })).resolves.toEqual({
      ok: true,
      dados: { tipo: "nao_entendi" },
    });
  });

  it("com a cota grátis do Groq gasta (429), avisa que a cota acabou", async () => {
    groqResponde({ error: { message: "Rate limit reached" } }, 429);
    await expect(entenderPedidoLivre({ frase: "um sambinha no sábado de noite" })).resolves.toEqual({
      ok: true,
      dados: { tipo: "cota_esgotada" },
    });
  });

  it("com o Groq fora do ar, responde que não entendeu", async () => {
    falsos.fetch.mockRejectedValue(new TypeError("fetch failed"));
    await expect(entenderPedidoLivre({ frase: "um sambinha no sábado de noite" })).resolves.toEqual({
      ok: true,
      dados: { tipo: "nao_entendi" },
    });
  });

  it("sem férias ativas, não chama a IA", async () => {
    falsos.viagemAtiva.mockResolvedValue(null);
    await expect(entenderPedidoLivre({ frase: "um sambinha" })).resolves.toEqual({ ok: true, dados: { tipo: "nao_entendi" } });
    expect(falsos.fetch).not.toHaveBeenCalled();
  });
});

describe("o que a conversa faz com o resultado", () => {
  it("o filtro, ou o motivo de não ter entendido", () => {
    const filtro = { dias: null, turno: "noite", categoria: null, gosto: null, preco: null, programaId: null } as const;
    expect(filtroOuMotivo({ ok: true, dados: { tipo: "entendido", filtro } })).toBe(filtro);
    expect(filtroOuMotivo({ ok: true, dados: { tipo: "nao_entendi" } })).toBe("nao_entendi");
    expect(filtroOuMotivo({ ok: true, dados: { tipo: "cota_esgotada" } })).toBe("cota_do_site");
    expect(filtroOuMotivo({ ok: false, erro: "Muitas tentativas.", motivo: "limite" })).toBe("limite_da_pessoa");
    expect(filtroOuMotivo({ ok: false, erro: "Sua sessão terminou.", motivo: "sem_sessao" })).toBe("nao_entendi");
    expect(filtroOuMotivo({ ok: false, erro: "Não deu." })).toBe("nao_entendi");
  });
});
