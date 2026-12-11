import { ESTILO_TITULO_PERGUNTA } from "./Formulario";
import { Icone, type NomeIcone } from "./Icone";

export type OpcaoSegmento<Valor extends string> = { valor: Valor; rotulo: string; icone?: NomeIcone };

/**
 * Escolha de uma opção em faixa, como "Quanto tempo leva?" e "Turno" das pranchas 07 e 08:
 * um fundo de chip com a opção marcada em branco.
 * Por baixo são radios de verdade, para funcionar no teclado (setas) e no leitor de tela.
 */
export function Segmentos<Valor extends string>({
  titulo,
  nome,
  opcoes,
  valor,
  aoMudar,
  descricao,
}: {
  titulo: string;
  nome: string;
  opcoes: readonly OpcaoSegmento<Valor>[];
  valor: Valor;
  aoMudar: (valor: Valor) => void;
  /** Frase embaixo da faixa ("A manhã, a tarde e a noite de terça ficam reservadas."). */
  descricao?: string;
}) {
  const idDescricao = descricao ? `${nome}-descricao` : undefined;
  return (
    <fieldset aria-describedby={idDescricao}>
      <legend className={ESTILO_TITULO_PERGUNTA}>{titulo}</legend>
      <div className="flex gap-1 rounded-[14px] bg-chip p-1">
        {opcoes.map((opcao) => {
          const marcada = opcao.valor === valor;
          return (
            <label
              key={opcao.valor}
              className={`flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[11px] px-1.5 py-1.5 text-center text-menor font-semibold leading-tight sm:gap-2 sm:text-corpo transition ${
                marcada ? "bg-cartao text-texto shadow-sm" : "text-texto-suave hover:text-texto"
              }`}
            >
              <input
                type="radio"
                name={nome}
                checked={marcada}
                onChange={() => aoMudar(opcao.valor)}
                className="sr-only"
              />
              {opcao.icone && <Icone nome={opcao.icone} tamanho={18} />}
              {opcao.rotulo}
            </label>
          );
        })}
      </div>
      {descricao && (
        <p id={idDescricao} className="mt-2 text-menor text-texto-suave">
          {descricao}
        </p>
      )}
    </fieldset>
  );
}
