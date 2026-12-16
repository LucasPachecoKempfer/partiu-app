import type { Atividade, TurnoBloqueado, Viagem } from "@/repositorio/tipos";

/**
 * Do jeito que o banco devolve para o jeito que as telas usam (src/repositorio/tipos.ts).
 * Só passam as colunas do app: o dono_id fica no banco. Isso
 * importa porque as telas devolvem o que leram ao gravar, e os esquemas .strict() recusariam
 * qualquer campo a mais.
 */

export const COLUNAS_DA_VIAGEM =
  "id, destino_id, nome_destino, fuso, data_inicio, data_fim, quem_vai, ritmo, gostos, ativa, criado_em, atualizado_em";

export const COLUNAS_DA_ATIVIDADE =
  "id, viagem_id, titulo, data, turno, turno_preferido, duracao, horario, local, nota, categoria, prioridade, " +
  "ao_ar_livre, data_fixa, serie_id, preco, ordem, estado, origem, sugestao_id, feita_em, criado_em, atualizado_em, " +
  "apagado_em";

export const COLUNAS_DO_BLOQUEIO = "id, viagem_id, data, turno, motivo";

export function paraViagem(linha: Viagem): Viagem {
  return {
    id: linha.id,
    destino_id: linha.destino_id ?? null,
    nome_destino: linha.nome_destino,
    fuso: linha.fuso,
    data_inicio: linha.data_inicio,
    data_fim: linha.data_fim,
    quem_vai: linha.quem_vai,
    ritmo: linha.ritmo,
    gostos: linha.gostos,
    ativa: linha.ativa,
    criado_em: linha.criado_em,
    atualizado_em: linha.atualizado_em,
  };
}

export function paraAtividade(linha: Atividade): Atividade {
  return {
    id: linha.id,
    viagem_id: linha.viagem_id,
    titulo: linha.titulo,
    data: linha.data,
    turno: linha.turno,
    turno_preferido: linha.turno_preferido,
    duracao: linha.duracao,
    horario: horaEMinuto(linha.horario),
    local: linha.local,
    nota: linha.nota,
    categoria: linha.categoria,
    prioridade: linha.prioridade,
    ao_ar_livre: linha.ao_ar_livre,
    data_fixa: linha.data_fixa,
    serie_id: linha.serie_id,
    preco: linha.preco,
    ordem: linha.ordem,
    estado: linha.estado,
    origem: linha.origem,
    sugestao_id: linha.sugestao_id ?? null,
    feita_em: linha.feita_em,
    criado_em: linha.criado_em,
    atualizado_em: linha.atualizado_em,
    apagado_em: linha.apagado_em,
  };
}

export function paraBloqueio(linha: TurnoBloqueado): TurnoBloqueado {
  return { id: linha.id, viagem_id: linha.viagem_id, data: linha.data, turno: linha.turno, motivo: linha.motivo };
}

/** O Postgres devolve o horário com segundos ("08:30:00"); as telas e o esquema usam "08:30". */
function horaEMinuto(horario: string | null | undefined): string | null {
  return horario ? horario.slice(0, 5) : null;
}
