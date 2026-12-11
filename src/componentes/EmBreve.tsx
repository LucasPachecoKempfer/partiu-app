import { Navbar } from "./Navbar";

/** Página provisória para as rotas da navbar que ainda não existem. */
export function EmBreve({ rota, titulo, etapa }: { rota: string; titulo: string; etapa: string }) {
  return (
    <>
      <Navbar ativo={rota} />
      <main className="largura-da-pagina flex-1 py-8 sm:py-12">
        <h1 className="text-titulo-pagina">{titulo}</h1>
        <p className="mt-3 text-texto-suave">Esta tela chega na {etapa}.</p>
      </main>
    </>
  );
}
