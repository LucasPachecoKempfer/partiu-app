import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AVISO_AO_ENTRAR } from "@/app/(conta)/entrar/avisos";
import { FormularioEntrar } from "@/app/(conta)/entrar/FormularioEntrar";
import { avisoDeEntrar, type AvisoDeEntrar } from "@/esquemas/conta";

// O aviso de Entrar aparece em coral quando algo que a pessoa fez não foi salvo, e em verde
// quando só explica por que ela está ali.

// As ações de servidor do formulário não rodam ao desenhar; só precisam existir.
vi.mock("@/servidor/acoes/conta", () => ({ entrar: vi.fn(), reenviarConfirmacao: vi.fn(), usarSemConta: vi.fn() }));

const DE_ERRO: readonly AvisoDeEntrar[] = [
  "mudanca-nao-entrou",
  "ferias-nao-entraram",
  "rascunho-nao-entrou",
  "rascunho-talvez-nao-entrou",
];
const QUE_EXPLICAM: readonly AvisoDeEntrar[] = ["conta-apagada", "sessao-acabou", "entre-de-novo"];

function formularioCom(aviso: AvisoDeEntrar) {
  return renderToString(createElement(FormularioEntrar, { aviso: AVISO_AO_ENTRAR[aviso] }));
}

describe("avisos de Entrar", () => {
  it.each(DE_ERRO)("%s é erro: algo não foi salvo", (aviso) => {
    expect(AVISO_AO_ENTRAR[aviso].tipo).toBe("erro");
  });

  it.each(QUE_EXPLICAM)("%s só explica", (aviso) => {
    expect(AVISO_AO_ENTRAR[aviso].tipo).toBe("informacao");
  });

  it("todo aviso novo precisa entrar numa das duas listas, para alguém decidir a cor dele", () => {
    expect([...DE_ERRO, ...QUE_EXPLICAM].toSorted()).toEqual([...avisoDeEntrar.options].toSorted());
  });

  it("todo aviso que a página aceita tem um texto", () => {
    for (const aviso of avisoDeEntrar.options) expect(AVISO_AO_ENTRAR[aviso].texto).not.toBe("");
  });

  it("o de erro sai em coral, como alerta", () => {
    const html = formularioCom("ferias-nao-entraram");
    expect(html).toContain('role="alert"');
    expect(html).toContain("bg-coral-claro text-coral-texto");
    expect(html).not.toContain("bg-mar-claro");
  });

  it("o que só explica sai em verde, sem alerta", () => {
    const html = formularioCom("conta-apagada");
    expect(html).toContain('role="status"');
    expect(html).toContain("bg-mar-claro text-mar");
    expect(html).not.toContain('role="alert"');
  });
});
