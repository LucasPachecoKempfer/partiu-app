import { describe, expect, it } from "vitest";
import { criarFalhaDasGravacoes } from "@/ganchos/falha-das-gravacoes";
import type { Falha } from "@/ganchos/falha-mais-nova";

// No Cronograma, duas gravações podem andar juntas (marcar uma atividade e logo outra). A que dá
// certo não pode apagar o erro da que falhou no meio dela.

function falhaNaTela() {
  const tela: { falha: Falha | null } = { falha: null };
  const falhas = criarFalhaDasGravacoes((falha) => {
    tela.falha = falha;
  });
  return { tela, falhas };
}

describe("o erro das gravações do plano", () => {
  it("uma gravação que dá certo tira o erro que já estava na tela", () => {
    const { tela, falhas } = falhaNaTela();
    falhas.falhar("Não deu para salvar agora. Tente de novo.");

    const deuCerto = falhas.comecar();
    deuCerto();
    expect(tela.falha).toBeNull();
  });

  it("um erro que chegou no meio de outra gravação fica, mesmo que ela dê certo", () => {
    const { tela, falhas } = falhaNaTela();
    falhas.comecar(); // marcar o museu
    const marcarPraia = falhas.comecar();

    // A do museu falha antes de a da praia voltar.
    falhas.falhar("Não deu para salvar agora. Tente de novo.");
    marcarPraia();
    expect(tela.falha?.mensagem).toBe("Não deu para salvar agora. Tente de novo.");
  });

  it("a mesma mensagem de novo é outra falha, e uma gravação começada antes dela não a tira", () => {
    const { tela, falhas } = falhaNaTela();
    falhas.falhar("Não deu para apagar agora. Tente de novo.");
    const primeira = tela.falha;
    const apagando = falhas.comecar();

    falhas.falhar("Não deu para apagar agora. Tente de novo.");
    expect(tela.falha).not.toBe(primeira);
    apagando();
    expect(tela.falha?.mensagem).toBe("Não deu para apagar agora. Tente de novo.");
  });

  it("sem erro na tela, dar certo não muda nada", () => {
    const { tela, falhas } = falhaNaTela();
    falhas.comecar()();
    expect(tela.falha).toBeNull();
  });
});
