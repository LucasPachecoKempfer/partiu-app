/** Peças comuns aos formulários do Partiu. */

/** Título de cada pergunta do formulário ("Quando?", "Quem vai?"). Use em <legend> ou <label>. */
export const ESTILO_TITULO_PERGUNTA = "mb-2.5 block font-semibold";

/** Mensagem de erro embaixo do campo. Ligue ao campo com aria-describedby={id}. */
export function MensagemDeErro({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} className="mt-2 text-menor font-semibold text-coral-texto">
      {texto}
    </p>
  );
}
