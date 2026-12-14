import { encaixar, type ContextoEncaixe } from "@/dominio/encaixe";
import { fraseDoLugar, proximaOrdem, type LugarDaAtividade } from "@/dominio/lugar-da-atividade";
import type { AtividadeNoPlano } from "@/dominio/plano";
import { lugaresDaRepeticao } from "@/dominio/repetir";
import { TURNO_NA_FRASE, type Categoria, type Duracao, type Turno } from "@/dominio/tipos";
import { horarioCurto, turnoDeAgora, turnoDoHorario } from "@/dominio/turnos";
import type { AtividadeEntrada } from "@/esquemas/atividade";

/** "Eu escolho o dia", "O Partiu encaixa" ou "Se der tempo" (sem dia, até sobrar um turno livre). */
export type ModoQuando = "escolho" | "encaixa" | "se_der_tempo";

/** O que a pessoa está preenchendo na gaveta Nova atividade (pranchas 07 e 08). */
export type RascunhoAtividade = {
  titulo: string;
  quando: ModoQuando;
  /** Só vale em "Eu escolho o dia". */
  data: string;
  /** "" quando a pessoa não deu horário. Não vale em "Se der tempo". */
  horario: string;
  duracao: Duracao;
  /** Só vale em "Eu escolho o dia" e fora do dia todo. */
  turno: Turno;
  /** Só vale em "Se der tempo" e fora do dia todo. null: qualquer turno serve. */
  turnoPreferido: Turno | null;
  local: string;
  categoria: Categoria | null;
  prioridadeAlta: boolean;
  aoArLivre: boolean;
  /** Uma cópia em cada dia, do lugar escolhido até a volta. Não vale em "Se der tempo". */
  repetirTodoDia: boolean;
};

export type ErrosAtividade = { titulo?: string; horario?: string };

/**
 * Começa no dia que a pessoa está vendo, se ainda der para marcar nele; senão, em hoje, ou no
 * primeiro que der (`diasParaEscolher`, de diasQueAindaDaoParaMarcar). À 1h da manhã a lista
 * ainda tem ontem (regra das 4h), mas quem vem de um dia passado quer começar em hoje. Num dia que é hoje, vem marcado
 * o turno de agora; em outro dia, a manhã. Com as férias acabadas, não há dia para escolher
 * e a gaveta começa no "Se der tempo".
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
    quando: diasParaEscolher.length > 0 ? "escolho" : "se_der_tempo",
    data,
    horario: "",
    duracao: "turno_todo",
    turno: data === hoje ? turnoDeAgora(agora, fuso) : "manha",
    turnoPreferido: null,
    local: "",
    categoria: null,
    prioridadeAlta: false,
    aoArLivre: false,
    repetirTodoDia: false,
  };
}

/**
 * Onde a atividade vai entrar. null quer dizer "Se der tempo": escolhido pela pessoa, ou quando
 * o "O Partiu encaixa" não acha turno livre.
 */
export function ondeVaiEntrar(rascunho: RascunhoAtividade, contexto: ContextoEncaixe): LugarDaAtividade {
  if (rascunho.quando === "se_der_tempo") return null;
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
  const horario = rascunho.quando === "se_der_tempo" ? null : rascunho.horario || null;
  return {
    id: identificacao.id,
    viagem_id: identificacao.viagemId,
    titulo: rascunho.titulo.trim(),
    data: lugar?.data ?? null,
    turno: lugar?.turno ?? null,
    turno_preferido: turnoPreferido(rascunho, lugar, horario),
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

/**
 * A pessoa pediu para repetir? Só vale com "Repetir todo dia" marcado e fora do Se der tempo.
 * Quem chama confere também se há um lugar para começar: o "O Partiu encaixa" pode não achar.
 */
export function pediuParaRepetir(rascunho: RascunhoAtividade): boolean {
  return rascunho.repetirTodoDia && rascunho.quando !== "se_der_tempo";
}

/** De onde vêm os ids do que a gaveta grava: o da série e o de cada cópia, pela posição. */
export type IdsDaGaveta = { daSerie: () => string; daCopia: (posicao: number) => string };

/**
 * Ids que ficam iguais enquanto a gaveta está aberta. Se a gravação falhar depois de o banco ter
 * gravado (a conexão caiu antes da resposta), salvar de novo reaproveita os mesmos ids, e o que já
 * tinha entrado é atualizado em vez de duplicado (com "Repetir todo dia", seriam centenas de cópias).
 */
export function criarIdsDaGaveta(novoId: () => string): IdsDaGaveta {
  let serie: string | null = null;
  const copias: string[] = [];
  return {
    daSerie: () => (serie ??= novoId()),
    daCopia: (posicao) => (copias[posicao] ??= novoId()),
  };
}

/**
 * Tudo o que o Salvar grava: uma atividade, ou, com "Repetir todo dia", uma cópia em cada dia
 * até a volta, todas com o mesmo serie_id. Cada cópia entra depois das que já estão no turno dela.
 */
export function montarAtividades(
  rascunho: RascunhoAtividade,
  lugar: LugarDaAtividade,
  contexto: {
    viagem: { id: string; data_fim: string };
    atividades: readonly (AtividadeNoPlano & { ordem?: number })[];
    ids: IdsDaGaveta;
  },
): AtividadeEntrada[] {
  const lugares = lugar && pediuParaRepetir(rascunho) ? lugaresDaRepeticao(lugar, contexto.viagem.data_fim) : [lugar];
  // No último dia da viagem a repetição tem um dia só: aí não é série.
  const serieId = lugares.length > 1 ? contexto.ids.daSerie() : null;

  return lugares.map((cada, posicao) => ({
    ...montarAtividade(rascunho, cada, {
      id: contexto.ids.daCopia(posicao),
      viagemId: contexto.viagem.id,
      ordem: proximaOrdem(contexto.atividades, cada),
    }),
    serie_id: serieId,
  }));
}

/**
 * O aviso depois de salvar a gaveta: "Café na padaria entrou na quinta, 24, de manhã.",
 * "... entrou em Se der tempo." ou, repetindo, "..., e se repete nos 10 dias seguintes."
 */
export function mensagemDeQuemEntrou(salvas: readonly { titulo: string }[], lugar: LugarDaAtividade): string {
  const [primeira, ...copias] = salvas;
  const entrou = `${primeira.titulo} entrou ${fraseDoLugar(lugar)}`;
  if (copias.length === 0) return `${entrou}.`;
  if (copias.length === 1) return `${entrou}, e se repete no dia seguinte.`;
  return `${entrou}, e se repete nos ${copias.length} dias seguintes.`;
}

/**
 * O turno preferido de quem fica no Se der tempo (o chip "Tarde" da lista): o que a pessoa
 * marcou em "Se der tempo", ou o do horário, quando o "O Partiu encaixa" não achou lugar.
 * Quem já tem lugar, ou ocupa o dia todo, não tem turno preferido.
 */
function turnoPreferido(rascunho: RascunhoAtividade, lugar: LugarDaAtividade, horario: string | null): Turno | null {
  if (lugar || rascunho.duracao === "dia_todo") return null;
  if (rascunho.quando === "se_der_tempo") return rascunho.turnoPreferido;
  return horario ? turnoDoHorario(horario) : null;
}
