import { somarDias } from "./datas";
import { diasDaSemana, segundaDaSemana, situacaoDoDia, type SituacaoDoDia } from "./semana";

/**
 * O mês aberto do cronograma (prancha 06): o calendário do mês, de segunda a domingo, com as
 * férias numa faixa, o que já passou, hoje, a ida e a volta e a semana que está aberta.
 * Um mês é guardado pelo seu primeiro dia: dezembro de 2026 é "2026-12-01".
 */

type DatasDaViagem = { data_inicio: string; data_fim: string };

/** Um dia no calendário do mês, com tudo o que a tela precisa para desenhá-lo. */
export type DiaNoMes = {
  data: string;
  /** false nos dias dos meses vizinhos, que só completam a primeira e a última semana. */
  doMes: boolean;
  situacao: SituacaoDoDia;
  /** O primeiro e o último dia das férias ganham um círculo. */
  idaOuVolta: boolean;
  /** A faixa das férias arredonda onde começa e termina: nas pontas das férias, da semana e do mês. */
  comecoDaFaixa: boolean;
  fimDaFaixa: boolean;
  /** A semana que a tira está mostrando ganha um contorno, só nos dias deste mês. */
  naSemanaAberta: boolean;
  comecoDaSemanaAberta: boolean;
  fimDaSemanaAberta: boolean;
};

/** O primeiro dia do mês desta data: "2026-12-23" vira "2026-12-01". */
export function primeiroDoMes(data: string): string {
  return `${data.slice(0, 7)}-01`;
}

/** Anda meses para a frente ou para trás: dezembro de 2026 mais 1 é janeiro de 2027. */
export function somarMeses(mes: string, quantidade: number): string {
  const contagem = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + quantidade;
  const ano = String(Math.floor(contagem / 12)).padStart(4, "0");
  const numero = String((contagem % 12) + 1).padStart(2, "0");
  return `${ano}-${numero}-01`;
}

/** Dá para abrir do mês da ida ao mês da volta; fora disso, fica no mais perto. */
export function limitarMes(mes: string, viagem: DatasDaViagem): string {
  const primeiro = primeiroDoMes(viagem.data_inicio);
  const ultimo = primeiroDoMes(viagem.data_fim);
  if (mes < primeiro) return primeiro;
  if (mes > ultimo) return ultimo;
  return mes;
}

export function temMesAntes(mes: string, viagem: DatasDaViagem): boolean {
  return mes > primeiroDoMes(viagem.data_inicio);
}

export function temMesDepois(mes: string, viagem: DatasDaViagem): boolean {
  return mes < primeiroDoMes(viagem.data_fim);
}

/**
 * O calendário mostra dois meses lado a lado. Se o dia escolhido na tira (pelo Hoje ou pelas
 * setas da semana) sair deles, o calendário vai junto para o mês desse dia.
 */
export function mesQueMostraODia(mes: string, dia: string, viagem: DatasDaViagem): string {
  const mesDoDia = primeiroDoMes(dia);
  if (mesDoDia === mes || mesDoDia === somarMeses(mes, 1)) return mes;
  return limitarMes(mesDoDia, viagem);
}

/** As semanas do calendário do mês, de segunda a domingo, cada dia já com as suas marcas. */
export function semanasDoMes(
  mes: string,
  { viagem, hoje, diaAberto }: { viagem: DatasDaViagem; hoje: string; diaAberto: string },
): DiaNoMes[][] {
  const ultimoDia = somarDias(somarMeses(mes, 1), -1);
  const semanaAberta = segundaDaSemana(diaAberto);

  const semanas: DiaNoMes[][] = [];
  for (let segunda = segundaDaSemana(mes); segunda <= ultimoDia; segunda = somarDias(segunda, 7)) {
    const aberta = segunda === semanaAberta;
    semanas.push(
      diasDaSemana(segunda).map((data, posicao) => {
        const doMes = data >= mes && data <= ultimoDia;
        // A linha do mês começa na segunda ou no dia 1 e termina no domingo ou no último dia.
        const comecoDaLinha = posicao === 0 || data === mes;
        const fimDaLinha = posicao === 6 || data === ultimoDia;
        const naSemanaAberta = aberta && doMes;
        return {
          data,
          doMes,
          situacao: situacaoDoDia(data, hoje, viagem),
          idaOuVolta: data === viagem.data_inicio || data === viagem.data_fim,
          comecoDaFaixa: comecoDaLinha || data === viagem.data_inicio,
          fimDaFaixa: fimDaLinha || data === viagem.data_fim,
          naSemanaAberta,
          comecoDaSemanaAberta: naSemanaAberta && comecoDaLinha,
          fimDaSemanaAberta: naSemanaAberta && fimDaLinha,
        };
      }),
    );
  }
  return semanas;
}
