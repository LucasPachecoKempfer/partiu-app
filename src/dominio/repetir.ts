import { diaDaSemanaCurto, diasEntre, numeroDoDia } from "./datas";
import { avisoNaOcupacao, type LugarDaAtividade } from "./lugar-da-atividade";
import { montarOcupacao, type AtividadeNoPlano, type TurnoBloqueado, type ViagemNoPlano } from "./plano";
import type { Duracao } from "./tipos";

/** Um dia com lugar: "Repetir todo dia" só vale para quem entra no cronograma, não no Se der tempo. */
type LugarComDia = NonNullable<LugarDaAtividade>;

/** Quantos dias com conflito o aviso nomeia antes de resumir em "e mais N". */
const DIAS_NOMEADOS_NO_AVISO = 3;

export const AVISO_ULTIMO_DIA = "É o último dia das férias: entra só nele, sem repetir.";

/**
 * "Repetir todo dia": o lugar escolhido e o mesmo turno em cada dia seguinte, até a volta
 * (modelo v1, "Repetir todo dia"). No último dia da viagem, sobra só ele.
 */
export function lugaresDaRepeticao(primeiro: LugarComDia, dataFim: string): LugarComDia[] {
  if (primeiro.data > dataFim) return [primeiro];
  return diasEntre(primeiro.data, dataFim).map((data) => ({ data, turno: primeiro.turno }));
}

/**
 * O que a gaveta diz antes de salvar uma repetição: até quando ela vai e em quais dias o turno
 * já está tomado ou o ritmo estoura. As cópias entram mesmo assim (decidido pelo Lucas em
 * 11/12/2026); o aviso só deixa a pessoa saber antes.
 * No último dia da viagem não há o que repetir: o aviso diz isso, e o do lugar, se houver.
 */
export function avisoDaRepeticao(
  lugares: readonly LugarComDia[],
  duracao: Duracao,
  plano: { viagem: ViagemNoPlano; atividades: readonly AtividadeNoPlano[]; bloqueados: readonly TurnoBloqueado[] },
): { texto: string; temConflito: boolean } {
  const ocupacao = montarOcupacao(plano.atividades, plano.bloqueados);
  const avisoDoDia = (lugar: LugarComDia) => avisoNaOcupacao(lugar, duracao, ocupacao, plano.viagem.ritmo);

  if (lugares.length === 1) {
    const conflito = avisoDoDia(lugares[0]);
    return {
      texto: conflito ? `${AVISO_ULTIMO_DIA} ${conflito}` : AVISO_ULTIMO_DIA,
      temConflito: conflito !== null,
    };
  }

  const ultimo = lugares[lugares.length - 1];
  const ate = `Repete em ${lugares.length} dias, até ${diaComNumero(ultimo.data)}.`;

  const comConflito = lugares.filter((lugar) => avisoDoDia(lugar) !== null);
  if (comConflito.length === 0) return { texto: ate, temConflito: false };

  const onde = comConflito.length === 1 ? "Em 1 deles" : `Em ${comConflito.length} deles`;
  const dias = listaDeDias(comConflito.map((lugar) => lugar.data));
  return {
    texto: `${ate} ${onde} já tem coisa marcada ou passa do ritmo (${dias}). Dá para salvar assim mesmo.`,
    temConflito: true,
  };
}

/**
 * O que muda ao apagar ou renomear uma cópia de "Repetir todo dia" com "esta e as próximas": ela
 * e as cópias dos dias seguintes. As dos dias que já passaram ficam como estão, para o que foi
 * feito continuar lá do jeito que foi. Fora de uma série, muda só ela.
 */
export function copiasDaquiParaFrente<Atividade extends AtividadeNoPlano>(
  atividade: Atividade,
  atividades: readonly Atividade[],
): Atividade[] {
  if (!atividade.serie_id || !atividade.data) return [atividade];
  const dataDaEscolhida = atividade.data;
  const proximas = atividades.filter(
    (outra) =>
      outra.id !== atividade.id &&
      outra.serie_id === atividade.serie_id &&
      !outra.apagado_em &&
      !!outra.data &&
      outra.data > dataDaEscolhida,
  );
  return [atividade, ...proximas];
}

/** "terça, 29", sem o "-feira", como nos outros avisos da gaveta. */
function diaComNumero(data: string): string {
  return `${diaDaSemanaCurto(data).toLowerCase()}, ${numeroDoDia(data)}`;
}

/** "sexta, 25 e sábado, 26" ou, com muitos, "sexta, 25, sábado, 26, domingo, 27 e mais 4". */
function listaDeDias(datas: readonly string[]): string {
  const nomeados = datas.slice(0, DIAS_NOMEADOS_NO_AVISO).map(diaComNumero);
  const resto = datas.length - nomeados.length;
  if (resto > 0) return `${nomeados.join(", ")} e mais ${resto}`;
  if (nomeados.length === 1) return nomeados[0];
  return `${nomeados.slice(0, -1).join(", ")} e ${nomeados[nomeados.length - 1]}`;
}
