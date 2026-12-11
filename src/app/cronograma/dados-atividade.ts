import { encaixar, type ContextoEncaixe } from "@/dominio/encaixe";
import type { LugarDaAtividade } from "@/dominio/lugar-da-atividade";
import { TURNO_NA_FRASE, type Categoria, type Duracao, type Turno } from "@/dominio/tipos";
import { horarioCurto, turnoDeAgora, turnoDoHorario } from "@/dominio/turnos";
import type { AtividadeEntrada } from "@/esquemas/atividade";

/** "Eu escolho o dia" ou "O Partiu encaixa". */
export type ModoQuando = "escolho" | "encaixa";

/** O que a pessoa está preenchendo na gaveta Nova atividade (pranchas 07 e 08). */
export type RascunhoAtividade = {
  titulo: string;
  quando: ModoQuando;
  /** Só vale em "Eu escolho o dia". */
  data: string;
  /** "" quando a pessoa não deu horário. */
  horario: string;
  duracao: Duracao;
  /** Só vale em "Eu escolho o dia" e fora do dia todo. */
  turno: Turno;
  local: string;
  categoria: Categoria | null;
  prioridadeAlta: boolean;
  aoArLivre: boolean;
};

export type ErrosAtividade = { titulo?: string; horario?: string };

/**
 * Começa no dia que a pessoa está vendo, se ainda der para marcar nele; senão, em hoje, ou no
 * primeiro que der (`diasParaEscolher`, de diasQueAindaDaoParaMarcar). À 1h da manhã a lista
 * ainda tem ontem (regra das 4h), mas quem vem de um dia passado quer começar em hoje. Num dia que é hoje, vem marcado
 * o turno de agora; em outro dia, a manhã. Com as férias acabadas, não há dia para escolher
 * e a gaveta começa no "O Partiu encaixa", que manda para Se der tempo.
 */
export function rascunhoInicial(
  dia: string,
  diasParaEscolher: readonly string[],
  hoje: string,
  agora: Date,
  fuso: string,
): RascunhoAtividade {
  const data = [dia, hoje, diasParaEscolher[0]].find((opcao) => diasParaEscolher.includes(opcao)) ?? dia;
  return {
    titulo: "",
    quando: diasParaEscolher.length > 0 ? "escolho" : "encaixa",
    data,
    horario: "",
    duracao: "turno_todo",
    turno: data === hoje ? turnoDeAgora(agora, fuso) : "manha",
    local: "",
    categoria: null,
    prioridadeAlta: false,
    aoArLivre: false,
  };
}

/** Onde a atividade vai entrar. null quer dizer "Se der tempo" (só no "O Partiu encaixa"). */
export function ondeVaiEntrar(rascunho: RascunhoAtividade, contexto: ContextoEncaixe): LugarDaAtividade {
  if (rascunho.quando === "encaixa") {
    return encaixar(
      { duracao: rascunho.duracao, categoria: rascunho.categoria, horario: rascunho.horario || null },
      contexto,
    );
  }
  return { data: rascunho.data, turno: rascunho.duracao === "dia_todo" ? null : rascunho.turno };
}

/**
 * Confere antes de salvar. O horário decide o turno (regra "Horário" do modelo v1), então
 * 12:30 com Manhã marcada é erro: a pessoa troca um dos dois.
 */
export function validarRascunho(rascunho: RascunhoAtividade): ErrosAtividade {
  const erros: ErrosAtividade = {};
  if (!rascunho.titulo.trim()) erros.titulo = "Escreva o que você vai fazer.";

  const turnoFoiEscolhido = rascunho.quando === "escolho" && rascunho.duracao !== "dia_todo";
  if (turnoFoiEscolhido && rascunho.horario) {
    const turnoCerto = turnoDoHorario(rascunho.horario);
    if (turnoCerto !== rascunho.turno) {
      erros.horario = `${horarioCurto(rascunho.horario)} é ${TURNO_NA_FRASE[turnoCerto]}. Mude o horário ou o turno.`;
    }
  }
  return erros;
}

export function temErros(erros: ErrosAtividade): boolean {
  return Object.values(erros).some(Boolean);
}

/** A atividade pronta para gravar, no lugar escolhido. Sem lugar, vai para Se der tempo. */
export function montarAtividade(
  rascunho: RascunhoAtividade,
  lugar: LugarDaAtividade,
  identificacao: { id: string; viagemId: string; ordem: number },
): AtividadeEntrada {
  const horario = rascunho.horario || null;
  return {
    id: identificacao.id,
    viagem_id: identificacao.viagemId,
    titulo: rascunho.titulo.trim(),
    data: lugar?.data ?? null,
    turno: lugar?.turno ?? null,
    // Em Se der tempo, o horário dado vira o turno preferido (o chip "Tarde" da lista).
    turno_preferido: !lugar && horario && rascunho.duracao !== "dia_todo" ? turnoDoHorario(horario) : null,
    duracao: rascunho.duracao,
    horario,
    local: rascunho.local.trim() || null,
    nota: null,
    categoria: rascunho.categoria,
    prioridade: rascunho.prioridadeAlta ? "alta" : "normal",
    ao_ar_livre: rascunho.aoArLivre,
    data_fixa: false,
    serie_id: null,
    preco: null,
    ordem: identificacao.ordem,
    estado: "planejada",
  };
}
