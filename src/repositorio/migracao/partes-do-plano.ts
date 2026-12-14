import type { PlanoDoNavegador, ViagemDoNavegador } from "@/esquemas/plano-do-navegador";

/**
 * O servidor aceita no máximo 1 MB por pedido (bodySizeLimit em next.config.ts), e um plano longo
 * passa disso: cada atividade tem uns 400 bytes, e uma viagem de um ano cheia chega a milhares.
 * Cada parte fica abaixo deste teto, com folga para o envelope do pedido.
 */
export const TAMANHO_MAXIMO_DA_PARTE = 700_000;

const codificador = new TextEncoder();

function tamanhoEmBytes(valor: unknown): number {
  return codificador.encode(JSON.stringify(valor)).length;
}

/**
 * Divide o plano em pedidos que cabem no teto, mantendo a ordem (a viagem ativa primeiro). A
 * viagem que não cabe inteira continua na parte seguinte: ela vai de novo, sem os turnos ocupados,
 * só para levar mais atividades. No banco, a migração só acrescenta o que a conta ainda não tem
 * (supabase/migrations/20261214000000_levar_plano_so_acrescenta.sql), então repetir a viagem não
 * muda nada nela.
 */
export function dividirEmPartes(
  viagens: PlanoDoNavegador,
  tamanhoMaximo: number = TAMANHO_MAXIMO_DA_PARTE,
): PlanoDoNavegador[] {
  const partes: PlanoDoNavegador[] = [];
  let parteAtual: ViagemDoNavegador[] = [];
  let tamanhoDaParte = 0;

  function fecharAParte() {
    if (parteAtual.length > 0) partes.push(parteAtual);
    parteAtual = [];
    tamanhoDaParte = 0;
  }

  /** Começa um pedaço da viagem na parte atual, ou numa nova se ele não couber. */
  function comecarPedaco(pedaco: ViagemDoNavegador): ViagemDoNavegador {
    const tamanho = tamanhoEmBytes(pedaco);
    if (tamanhoDaParte + tamanho > tamanhoMaximo) fecharAParte();
    parteAtual.push(pedaco);
    tamanhoDaParte += tamanho;
    return pedaco;
  }

  for (const { viagem, atividades, bloqueios } of viagens) {
    let pedaco = comecarPedaco({ viagem, atividades: [], bloqueios });
    for (const atividade of atividades) {
      // A vírgula entre as atividades da lista.
      const tamanho = tamanhoEmBytes(atividade) + 1;
      if (tamanhoDaParte + tamanho > tamanhoMaximo) {
        fecharAParte();
        pedaco = comecarPedaco({ viagem, atividades: [], bloqueios: [] });
      }
      pedaco.atividades.push(atividade);
      tamanhoDaParte += tamanho;
    }
  }
  fecharAParte();
  return partes;
}
