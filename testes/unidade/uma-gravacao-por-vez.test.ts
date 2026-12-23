import { describe, expect, it, vi } from "vitest";
import { criarUmaGravacaoPorVez } from "@/app/uma-gravacao-por-vez";

/** Uma gravação que só termina quando o teste manda. */
function gravacaoQueEspera() {
  let terminar: () => void = () => {};
  let falhar: (erro: Error) => void = () => {};
  const gravacao = vi.fn(
    () =>
      new Promise<void>((resolver, rejeitar) => {
        terminar = resolver;
        falhar = rejeitar;
      }),
  );
  return { gravacao, terminar: () => terminar(), falhar: (erro: Error) => falhar(erro) };
}

describe("uma gravação por vez", () => {
  it("o segundo toque, antes de a primeira gravação voltar, não grava nada", async () => {
    const trava = criarUmaGravacaoPorVez(() => {});
    const primeira = gravacaoQueEspera();
    const segunda = vi.fn(async () => {});

    const gravandoAPrimeira = trava.gravar(primeira.gravacao);
    // Resolve sem erro: a gaveta do Início não pode mostrar "Não deu para salvar" num toque segurado.
    await expect(trava.gravar(segunda)).resolves.toBeUndefined();
    expect(segunda).not.toHaveBeenCalled();
    expect(trava.ocupada()).toBe(true);

    primeira.terminar();
    await gravandoAPrimeira;
    expect(trava.ocupada()).toBe(false);
    await trava.gravar(segunda);
    expect(segunda).toHaveBeenCalledOnce();
  });

  it("avisa a tela quando começa e quando termina", async () => {
    const aoMudar = vi.fn();
    const trava = criarUmaGravacaoPorVez(aoMudar);
    await trava.gravar(async () => {});
    expect(aoMudar.mock.calls).toEqual([[true], [false]]);
  });

  it("solta a trava mesmo quando a gravação falha", async () => {
    const aoMudar = vi.fn();
    const trava = criarUmaGravacaoPorVez(aoMudar);
    const comFalha = gravacaoQueEspera();
    const gravando = trava.gravar(comFalha.gravacao);
    comFalha.falhar(new Error("sem rede"));
    await expect(gravando).rejects.toThrow("sem rede");
    expect(trava.ocupada()).toBe(false);
    expect(aoMudar).toHaveBeenLastCalledWith(false);
  });
});
