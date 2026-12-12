import { diasEntre, noDiaDaSemana, numeroDoDia } from "./datas";
import type { Encaixe } from "./encaixe";
import { diaCorrente } from "./ficou-para-tras";
import {
  diaEstaLivre,
  montarOcupacao,
  respeitaRitmo,
  vagasLivres,
  VAGAS_DA_DURACAO,
  type AtividadeNoPlano,
  type OcupacaoDia,
  type TurnoBloqueado,
  type ViagemNoPlano,
} from "./plano";
import { ROTULO_RITMO, TURNO_NA_FRASE, type Duracao, type Ritmo } from "./tipos";

/**
 * O lugar de uma atividade nova: um dia e um turno (turno null no dia todo),
 * ou null para "Se der tempo". É o mesmo formato que o encaixe devolve.
 */
export type LugarDaAtividade = Encaixe;

const DA_PARA_SALVAR = "Dá para salvar assim mesmo.";

/**
 * Avisa quando o lugar escolhido à mão já está tomado. Não impede de salvar: a pessoa
 * pode querer dois programas na mesma tarde (modelo v1, "Dia todo" e "Conflito de turno").
 */
export function avisoDoLugar(
  lugar: LugarDaAtividade,
  duracao: Duracao,
  plano: { viagem: ViagemNoPlano; atividades: readonly AtividadeNoPlano[]; bloqueados: readonly TurnoBloqueado[] },
): string | null {
  if (!lugar) return null;
  const ocupacao = montarOcupacao(plano.atividades, plano.bloqueados);
  return avisoNaOcupacao(lugar, duracao, ocupacao, plano.viagem.ritmo);
}

/**
 * O mesmo aviso, com a ocupação do plano já montada. Quem confere muitos dias de uma vez
 * (Repetir todo dia, até 366) monta a ocupação uma vez só, em vez de percorrer o plano inteiro
 * a cada dia, e a cada tecla digitada na gaveta.
 */
export function avisoNaOcupacao(
  lugar: NonNullable<LugarDaAtividade>,
  duracao: Duracao,
  ocupacao: ReadonlyMap<string, OcupacaoDia>,
  ritmo: Ritmo,
): string | null {
  const dia = ocupacao.get(lugar.data);

  if (duracao === "dia_todo" || !lugar.turno) {
    return diaEstaLivre(dia) ? null : `Esse dia já tem coisa marcada. ${DA_PARA_SALVAR}`;
  }

  const turno = lugar.turno;
  if (dia?.bloqueado[turno]) return `Esse turno está marcado como ocupado. ${DA_PARA_SALVAR}`;
  if (dia?.diaTodo) return `Esse dia já tem um programa de dia todo. ${DA_PARA_SALVAR}`;
  if (vagasLivres(dia, turno) < VAGAS_DA_DURACAO[duracao]) return `Esse turno já está cheio. ${DA_PARA_SALVAR}`;
  if (!respeitaRitmo(dia, turno, ritmo)) {
    const rotulo = ROTULO_RITMO[ritmo];
    return `Com ela, o dia passa do ritmo ${rotulo.nome.toLowerCase()} (${rotulo.descricao}). ${DA_PARA_SALVAR}`;
  }
  return null;
}

/**
 * Os dias em que dá para pôr uma atividade nova: de hoje até a volta.
 * Dia que já acabou fica de fora, senão a atividade viraria "Ficou para trás" na hora.
 * "Hoje" segue a regra das 4h (diaCorrente): à 1h da manhã, a noite de ontem ainda vale.
 * Depois da viagem, a lista fica vazia.
 */
export function diasQueAindaDaoParaMarcar(
  viagem: { data_inicio: string; data_fim: string; fuso: string },
  agora: Date,
): string[] {
  const hoje = diaCorrente(agora, viagem.fuso);
  const primeiro = hoje > viagem.data_inicio ? hoje : viagem.data_inicio;
  return primeiro > viagem.data_fim ? [] : diasEntre(primeiro, viagem.data_fim);
}

/** Entra depois das que já estão no mesmo lugar (dia e turno, ou Se der tempo). */
export function proximaOrdem(
  atividades: readonly (AtividadeNoPlano & { ordem?: number })[],
  lugar: LugarDaAtividade,
): number {
  const noMesmoLugar = atividades.filter((atividade) =>
    lugar ? atividade.data === lugar.data && (atividade.turno ?? null) === lugar.turno : !atividade.data,
  );
  if (noMesmoLugar.length === 0) return 0;
  return Math.max(...noMesmoLugar.map((atividade) => atividade.ordem ?? 0)) + 1;
}

/** "na quinta, 24, à tarde", "no sábado, 26, o dia todo" ou "em Se der tempo". */
export function fraseDoLugar(lugar: LugarDaAtividade): string {
  if (!lugar) return "em Se der tempo";
  const quando = lugar.turno ? TURNO_NA_FRASE[lugar.turno] : "o dia todo";
  return `${noDiaDaSemana(lugar.data)}, ${numeroDoDia(lugar.data)}, ${quando}`;
}
