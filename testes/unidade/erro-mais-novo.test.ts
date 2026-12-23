import { describe, expect, it } from "vitest";
import {
  anotarFalhas,
  falhaCom,
  mensagemParaMostrar,
  NENHUMA_FALHA_VISTA,
  type Falha,
  type FalhasVistas,
} from "@/ganchos/falha-mais-nova";
import { ERRO_AO_SALVAR } from "@/ganchos/useCronograma";

// As falhas de cada desenho, na ordem em que o Início e o Assistente passam ao useErroMaisNovo:
// [a das gravações do assistente, a do cronograma].
const DE_UM_ADICIONAR = "Não deu para adicionar o Arpoador. Tente de novo.";
const ADICIONAR = falhaCom(DE_UM_ADICIONAR);
const SALVAR = falhaCom(ERRO_AO_SALVAR);

function mostradoDepoisDe(...desenhos: (Falha | null)[][]): string | null {
  let vistas: FalhasVistas = NENHUMA_FALHA_VISTA;
  for (const falhas of desenhos) vistas = anotarFalhas(vistas, falhas);
  return mensagemParaMostrar(vistas, desenhos[desenhos.length - 1]);
}

describe("a falha mais nova no alto da tela", () => {
  it("sem falha, nada aparece", () => {
    expect(mostradoDepoisDe([null, null])).toBeNull();
  });

  it("a falha do cronograma que chega depois aparece na frente da falha velha do assistente", () => {
    expect(mostradoDepoisDe([ADICIONAR, null], [ADICIONAR, SALVAR])).toBe(ERRO_AO_SALVAR);
  });

  it("a falha do assistente que chega depois aparece na frente da falha velha do cronograma", () => {
    expect(mostradoDepoisDe([null, SALVAR], [ADICIONAR, SALVAR])).toBe(DE_UM_ADICIONAR);
  });

  it("a mesma falha de novo, com o mesmo texto e sem sair antes, volta para a frente", () => {
    expect(mostradoDepoisDe([null, SALVAR], [ADICIONAR, SALVAR], [ADICIONAR, falhaCom(ERRO_AO_SALVAR)])).toBe(
      ERRO_AO_SALVAR,
    );
  });

  it("uma falha com outro texto, sem sair antes, conta como nova", () => {
    const apagar = "Não deu para apagar. Tente de novo.";
    expect(mostradoDepoisDe([null, SALVAR], [ADICIONAR, SALVAR], [ADICIONAR, falhaCom(apagar)])).toBe(apagar);
  });

  it("quando a mais nova sai, a outra que sobrou volta a aparecer", () => {
    expect(mostradoDepoisDe([ADICIONAR, null], [ADICIONAR, SALVAR], [ADICIONAR, null])).toBe(DE_UM_ADICIONAR);
  });

  it("quando a velha sai, a mais nova continua", () => {
    expect(mostradoDepoisDe([ADICIONAR, null], [ADICIONAR, SALVAR], [null, SALVAR])).toBe(ERRO_AO_SALVAR);
  });

  it("quando as duas saem, nada aparece, e a que volta depois aparece", () => {
    expect(mostradoDepoisDe([ADICIONAR, SALVAR], [null, null])).toBeNull();
    expect(mostradoDepoisDe([ADICIONAR, SALVAR], [null, null], [ADICIONAR, null])).toBe(DE_UM_ADICIONAR);
  });

  it("as duas no mesmo desenho, como num Desfazer que falha: aparece a mensagem própria do Desfazer", () => {
    const doDesfazer = "Não deu para desfazer: Arpoador continua onde está agora.";
    expect(mostradoDepoisDe([null, null], [falhaCom(doDesfazer), SALVAR])).toBe(doDesfazer);
  });

  it("sem mudança, devolve o mesmo objeto, para o desenho não entrar em laço", () => {
    const vistas = anotarFalhas(NENHUMA_FALHA_VISTA, [SALVAR, null]);
    expect(anotarFalhas(vistas, [SALVAR, null])).toBe(vistas);
  });
});
