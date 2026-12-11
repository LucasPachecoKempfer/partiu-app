import { Icone } from "./Icone";

/**
 * A lixeira ao lado da atividade. Antes de apagar, a tela pergunta (ConfirmarApagar); depois,
 * vem o aviso com Desfazer (prancha 11). Fica sempre visível e discreta: no toque não existe hover.
 */
export function BotaoApagar({
  titulo,
  sobreMar = false,
  aoApagar,
}: {
  /** O título da atividade, para o leitor de tela ouvir "Apagar Museu do Amanhã". */
  titulo: string;
  /** No cartão do turno de agora, que tem fundo mar. */
  sobreMar?: boolean;
  aoApagar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoApagar}
      aria-label={`Apagar ${titulo}`}
      title="Apagar"
      className={`grid size-8 shrink-0 place-items-center rounded-full transition ${
        sobreMar
          ? "text-mar-claro hover:bg-branco/15 hover:text-branco"
          : "text-texto-suave hover:bg-coral-claro hover:text-coral-texto"
      }`}
    >
      <Icone nome="lixeira" tamanho={18} />
    </button>
  );
}
