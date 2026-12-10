/**
 * Quando a leitura do plano salvo falha. A causa mais comum é o navegador bloquear o IndexedDB
 * (janela anônima, armazenamento desligado); o erro de verdade fica no console.
 */
export function ErroAoAbrirPlano() {
  return (
    <section role="alert" className="mx-auto mt-16 max-w-md text-center">
      <h1 className="text-titulo-secao">Não deu para abrir o plano salvo</h1>
      <p className="mt-2 text-texto-suave">
        Sem conta, o plano fica guardado neste navegador. Em janela anônima ou com o armazenamento
        do site bloqueado, ele não consegue abrir. Tente numa janela normal.
      </p>
    </section>
  );
}
