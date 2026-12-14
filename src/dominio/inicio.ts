import { quantidadeDeDias } from "./datas";
import { contagemDasFerias } from "./semana";
import { horarioNoFuso } from "./turnos";

/**
 * O topo do Início (prancha 03): "Boa tarde, Bia" e "Rio de Janeiro. Dia 5 de 16 das férias.".
 */

type DatasDaViagem = { data_inicio: string; data_fim: string };

/**
 * "Bom dia" das 5h às 11h59, "Boa tarde" até 18h59 e "Boa noite" depois, no fuso da viagem,
 * com o primeiro nome de quem tem conta. Sem conta, ou sem nome, fica só "Boa tarde".
 */
export function saudacao(instante: Date, fuso: string, primeiroNome: string | null = null): string {
  const periodo = periodoDoDia(Number(horarioNoFuso(instante, fuso).slice(0, 2)));
  return primeiroNome ? `${periodo}, ${primeiroNome}` : periodo;
}

function periodoDoDia(hora: number): string {
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 19) return "Boa tarde";
  return "Boa noite";
}

/** "Dia 5 de 16 das férias." durante a viagem; antes e depois, a contagem do cartão do destino. */
export function emQueDiaDasFerias(viagem: DatasDaViagem, hoje: string): string {
  if (hoje < viagem.data_inicio || hoje > viagem.data_fim) return `${contagemDasFerias(viagem, hoje)}.`;
  const dia = quantidadeDeDias(viagem.data_inicio, hoje);
  const total = quantidadeDeDias(viagem.data_inicio, viagem.data_fim);
  return `Dia ${dia} de ${total} das férias.`;
}

/** O turno ganha o "Feito" quando tem atividade e todas foram feitas. */
export function turnoFeito(atividades: readonly { estado: string }[]): boolean {
  return atividades.length > 0 && atividades.every((atividade) => atividade.estado === "feita");
}
