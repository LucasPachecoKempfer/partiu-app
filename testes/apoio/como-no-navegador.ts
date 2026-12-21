import { vi } from "vitest";

/**
 * Faz o useSyncExternalStore se comportar como no navegador depois da hidratação: assina e lê o
 * valor do navegador. Sem isso, o renderToString usa o terceiro argumento, o valor do servidor.
 * Vale para os módulos importados depois da chamada; quem usa desfaz com vi.doUnmock("react").
 */
export function comoNoNavegador() {
  vi.doMock("react", async (importarOriginal) => ({
    ...(await importarOriginal<typeof import("react")>()),
    useSyncExternalStore: (assinar: (avisar: () => void) => () => void, lerNoNavegador: () => unknown) => {
      assinar(() => {});
      return lerNoNavegador();
    },
  }));
}
