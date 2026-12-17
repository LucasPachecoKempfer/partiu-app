import { beforeEach, describe, expect, it } from "vitest";
import { conversaDaAba, esquecerConversaDaAba, guardarConversaDaAba } from "@/app/assistente/conversa-da-aba";

type Mensagem = { id: string; autor: "pessoa" | "assistente" };

const ABERTURA: Mensagem = { id: "abertura", autor: "assistente" };
const PEDIDO: Mensagem = { id: "pedido", autor: "pessoa" };
const RESPOSTA: Mensagem = { id: "resposta", autor: "assistente" };

describe("a conversa que segue entre o Início e a tela do Assistente", () => {
  beforeEach(() => esquecerConversaDaAba());

  it("sem conversa guardada, cada tela começa do zero", () => {
    expect(conversaDaAba<Mensagem>("viagem-1")).toBeNull();
  });

  it("a outra tela retoma a conversa das mesmas férias como estava", () => {
    guardarConversaDaAba("viagem-1", [ABERTURA, PEDIDO, RESPOSTA]);
    expect(conversaDaAba<Mensagem>("viagem-1")).toEqual([ABERTURA, PEDIDO, RESPOSTA]);
  });

  it("outras férias começam do zero: a conversa falava de outro plano", () => {
    guardarConversaDaAba("viagem-1", [ABERTURA, PEDIDO, RESPOSTA]);
    expect(conversaDaAba<Mensagem>("viagem-2")).toBeNull();
  });

  it("um pedido que ficou sem resposta sai do fim, para a conversa não terminar na fala da pessoa", () => {
    guardarConversaDaAba("viagem-1", [ABERTURA, PEDIDO, RESPOSTA, { id: "sem-resposta", autor: "pessoa" }]);
    expect(conversaDaAba<Mensagem>("viagem-1")).toEqual([ABERTURA, PEDIDO, RESPOSTA]);
  });

  it("se só sobra a fala da pessoa, começa do zero", () => {
    guardarConversaDaAba("viagem-1", [PEDIDO]);
    expect(conversaDaAba<Mensagem>("viagem-1")).toBeNull();
  });

  it("retomar não muda a conversa guardada", () => {
    const mensagens = [ABERTURA, PEDIDO];
    guardarConversaDaAba("viagem-1", mensagens);
    conversaDaAba<Mensagem>("viagem-1");
    expect(mensagens).toEqual([ABERTURA, PEDIDO]);
  });
});
