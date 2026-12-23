import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { comGravacoesContadas, haGravacaoEmAndamento, assinarGravacoes } from "@/repositorio/gravacoes-em-andamento";
import { criarRepositorioLocal } from "@/repositorio/local/repositorio-local";
import { LEITURAS } from "@/repositorio/leituras";
import type { Repositorio } from "@/repositorio/tipos";
import { contratoDoRepositorio } from "../apoio/contrato-do-repositorio";

// O aviso "Salvando…" aparece enquanto uma gravação do plano não volta. Leituras e o "Ficou para
// trás" automático das 4h não contam: não respondem a um toque.

/** Uma promessa que só termina quando o teste manda. */
function promessaQueEspera<Valor>() {
  let terminar: (valor: Valor) => void = () => {};
  let falhar: (erro: Error) => void = () => {};
  const promessa = new Promise<Valor>((resolver, rejeitar) => {
    terminar = resolver;
    falhar = rejeitar;
  });
  return { promessa, terminar, falhar };
}

function repositorioDeMentira(metodos: Partial<Repositorio>): Repositorio {
  return metodos as Repositorio;
}

// A contagem é do módulo e vale para o arquivo todo: um teste que falha no meio pode deixá-la
// acesa. Conferir antes de cada teste faz a falha aparecer no teste certo, e não nos seguintes.
beforeEach(() => {
  expect(haGravacaoEmAndamento()).toBe(false);
});

describe("gravações em andamento", () => {
  it("conta a gravação do começo até voltar", async () => {
    const gravacao = promessaQueEspera<void>();
    const repositorio = comGravacoesContadas(repositorioDeMentira({ apagarAtividades: () => gravacao.promessa }));

    const apagando = repositorio.apagarAtividades(["museu"]);
    expect(haGravacaoEmAndamento()).toBe(true);
    gravacao.terminar();
    await apagando;
    expect(haGravacaoEmAndamento()).toBe(false);
  });

  it("uma gravação que falha também para de contar, e o erro segue para quem chamou", async () => {
    const gravacao = promessaQueEspera<void>();
    const repositorio = comGravacoesContadas(repositorioDeMentira({ desbloquearTurno: () => gravacao.promessa }));

    const desbloqueando = repositorio.desbloquearTurno("noite");
    gravacao.falhar(new Error("sem rede"));
    await expect(desbloqueando).rejects.toThrow("sem rede");
    expect(haGravacaoEmAndamento()).toBe(false);
  });

  it("duas gravações juntas: o aviso fica até a última voltar", async () => {
    const primeira = promessaQueEspera<void>();
    const segunda = promessaQueEspera<void>();
    const repositorio = comGravacoesContadas(
      repositorioDeMentira({ apagarAtividades: () => primeira.promessa, desfazerApagar: () => segunda.promessa }),
    );

    const apagando = repositorio.apagarAtividades(["museu"]);
    const desfazendo = repositorio.desfazerApagar(["praia"]);
    primeira.terminar();
    await apagando;
    expect(haGravacaoEmAndamento()).toBe(true);
    segunda.terminar();
    await desfazendo;
    expect(haGravacaoEmAndamento()).toBe(false);
  });

  it.each([...LEITURAS, "marcarComoFicouParaTras" as const])("%s não conta", async (nome) => {
    const leitura = promessaQueEspera<void>();
    const repositorio = comGravacoesContadas(repositorioDeMentira({ [nome]: () => leitura.promessa }));

    const lendo = (repositorio[nome] as () => Promise<void>)();
    expect(haGravacaoEmAndamento()).toBe(false);
    leitura.terminar();
    await lendo;
  });

  it("avisa quem assinou quando a gravação começa e quando termina", async () => {
    const ouvinte = vi.fn();
    const cancelar = assinarGravacoes(ouvinte);
    const repositorio = comGravacoesContadas(repositorioDeMentira({ ativarViagem: async () => {} }));

    await repositorio.ativarViagem("viagem");
    expect(ouvinte).toHaveBeenCalledTimes(2);

    cancelar();
    await repositorio.ativarViagem("viagem");
    expect(ouvinte).toHaveBeenCalledTimes(2);
  });
});

describe("repositório do navegador com as gravações contadas: o que todo repositório faz", () => {
  // Contar não pode perder método nem trocar o que entra e sai. O beforeEach acima confere ainda
  // que nenhuma gravação de verdade deixa o aviso aceso.
  contratoDoRepositorio(async () => comGravacoesContadas(criarRepositorioLocal({ fabrica: new IDBFactory() })));
});
