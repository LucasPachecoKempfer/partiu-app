import { dataPorExtenso, diaDaSemana, nomeDoDia, quantidadeDeDias, somarDias } from "./datas";

/**
 * A semana do cronograma (prancha 05): de segunda a domingo, um dia escolhido por vez.
 * "Hoje" é o dia do calendário no fuso da viagem (dataNoFuso), não o dia do corte das 4h
 * do Ficou para trás: à 1h da manhã, quem abre o cronograma já espera ver o dia novo.
 */

type DatasDaViagem = { data_inicio: string; data_fim: string };

export type SituacaoDoDia = "fora_das_ferias" | "passou" | "hoje" | "por_vir";

/** A segunda-feira da semana desta data. */
export function segundaDaSemana(data: string): string {
  const diasDesdeSegunda = (diaDaSemana(data) + 6) % 7;
  return somarDias(data, -diasDesdeSegunda);
}

/** Os 7 dias da semana desta data, de segunda a domingo. */
export function diasDaSemana(data: string): string[] {
  const segunda = segundaDaSemana(data);
  return Array.from({ length: 7 }, (_vazio, posicao) => somarDias(segunda, posicao));
}

export function situacaoDoDia(data: string, hoje: string, viagem: DatasDaViagem): SituacaoDoDia {
  if (data < viagem.data_inicio || data > viagem.data_fim) return "fora_das_ferias";
  if (data < hoje) return "passou";
  if (data === hoje) return "hoje";
  return "por_vir";
}

/** O cronograma abre em hoje; antes das férias, no primeiro dia; depois, no último. */
export function diaInicial(viagem: DatasDaViagem, hoje: string): string {
  return dentroDaViagem(hoje, viagem);
}

/** Uma semana para trás (-1) ou para a frente (1), sem sair das férias. */
export function outraSemana(dia: string, sentido: -1 | 1, viagem: DatasDaViagem): string {
  return dentroDaViagem(somarDias(dia, 7 * sentido), viagem);
}

export function temSemanaAntes(dia: string, viagem: DatasDaViagem): boolean {
  return segundaDaSemana(dia) > viagem.data_inicio;
}

export function temSemanaDepois(dia: string, viagem: DatasDaViagem): boolean {
  return somarDias(segundaDaSemana(dia), 6) < viagem.data_fim;
}

/** "Hoje, quarta-feira", "Amanhã, quinta-feira" ou "Sábado, 26 de dezembro". */
export function tituloDoDia(data: string, hoje: string): string {
  const dia = nomeDoDia(data);
  if (data === hoje) return `Hoje, ${dia}`;
  if (data === somarDias(hoje, 1)) return `Amanhã, ${dia}`;
  if (data === somarDias(hoje, -1)) return `Ontem, ${dia}`;
  return `${maiuscula(dia)}, ${dataPorExtenso(data)}`;
}

/** O que o cartão do destino diz: "Faltam 11 dias de férias", "Último dia de férias". */
export function contagemDasFerias(viagem: DatasDaViagem, hoje: string): string {
  if (hoje < viagem.data_inicio) {
    const ate = quantidadeDeDias(hoje, viagem.data_inicio) - 1;
    return ate === 1 ? "As férias começam amanhã" : `Faltam ${ate} dias para as férias`;
  }
  if (hoje > viagem.data_fim) return "As férias acabaram";

  // Sem contar hoje: no dia 23 de uma viagem que vai até 3 de janeiro, faltam 11.
  const restantes = quantidadeDeDias(hoje, viagem.data_fim) - 1;
  if (restantes === 0) return "Último dia de férias";
  return restantes === 1 ? "Falta 1 dia de férias" : `Faltam ${restantes} dias de férias`;
}

function dentroDaViagem(data: string, viagem: DatasDaViagem): string {
  if (data < viagem.data_inicio) return viagem.data_inicio;
  if (data > viagem.data_fim) return viagem.data_fim;
  return data;
}

function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
