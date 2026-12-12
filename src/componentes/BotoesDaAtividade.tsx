import { Icone, type NomeIcone } from "./Icone";

type PropsDoBotao = {
  /** O título da atividade, para o leitor de tela ouvir "Apagar Museu do Amanhã". */
  titulo: string;
  /** No cartão do turno de agora, que tem fundo mar. */
  sobreMar?: boolean;
  aoClicar: () => void;
};

/** O lápis ao lado da atividade: abre a caixa para dar outro nome (RenomearAtividade). */
export function BotaoRenomear({ titulo, sobreMar = false, aoClicar }: PropsDoBotao) {
  return (
    <BotaoRedondo
      icone="lapis"
      acao="Renomear"
      titulo={titulo}
      sobreMar={sobreMar}
      corAoPassar="hover:bg-mar-claro hover:text-mar"
      aoClicar={aoClicar}
    />
  );
}

/**
 * A lixeira ao lado da atividade. Antes de apagar, a tela pergunta (ConfirmarApagar); depois,
 * vem o aviso com Desfazer (prancha 11).
 */
export function BotaoApagar({ titulo, sobreMar = false, aoClicar }: PropsDoBotao) {
  return (
    <BotaoRedondo
      icone="lixeira"
      acao="Apagar"
      titulo={titulo}
      sobreMar={sobreMar}
      corAoPassar="hover:bg-coral-claro hover:text-coral-texto"
      aoClicar={aoClicar}
    />
  );
}

/** Botão pequeno só com ícone. Fica sempre visível e discreto: no toque não existe hover. */
function BotaoRedondo({
  icone,
  acao,
  titulo,
  sobreMar,
  corAoPassar,
  aoClicar,
}: Required<PropsDoBotao> & { icone: NomeIcone; acao: string; corAoPassar: string }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-label={`${acao} ${titulo}`}
      title={acao}
      className={`grid size-8 shrink-0 place-items-center rounded-full transition ${
        sobreMar ? "text-mar-claro hover:bg-branco/15 hover:text-branco" : `text-texto-suave ${corAoPassar}`
      }`}
    >
      <Icone nome={icone} tamanho={18} />
    </button>
  );
}
