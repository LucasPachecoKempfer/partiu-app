import {
  type AtividadeDoAssistente,
  type ContextoDoAssistente,
  diaNoComecoDaFrase,
  turnosParaDeixarLivre,
} from "./assistente";
import { diaCorrente } from "./ficou-para-tras";
import { diasQueAindaDaoParaMarcar } from "./lugar-da-atividade";
import { diaEstaLivre, montarOcupacao, turnoJaComecou, turnosOcupados, type OcupacaoDia } from "./plano";
import { ROTULO_RITMO, type Ritmo, type Turno } from "./tipos";

/**
 * Uma pergunta que o assistente faz sem a pessoa pedir, por regra (docs/plano-etapa-3.md,
 * decisão 10): uma por conversa, no começo. Responder "Não precisa" guarda o id, e a mesma
 * pergunta não volta nesta viagem.
 */
export type PerguntaProativa =
  | { id: string; tipo: "deixar_livre"; texto: string; data: string; turno: Turno; motivo: string }
  | { id: string; tipo: "acima_do_ritmo"; texto: string; data: string }
  | { id: string; tipo: "dia_vazio"; texto: string; data: string };

/**
 * Datas fixas em que vale deixar a tarde livre. O Carnaval fica de fora por enquanto: muda de
 * data todo ano, e a pergunta certa depende de a pessoa querer bloco ou sossego.
 */
const DATAS_FIXAS: readonly { mesEDia: string; frase: string; motivo: string }[] = [
  { mesEDia: "12-24", frase: "tem a ceia de Natal", motivo: "Preparativos da ceia de Natal" },
  { mesEDia: "12-31", frase: "é Réveillon", motivo: "Preparativos do Réveillon" },
];

type Contexto = ContextoDoAssistente<AtividadeDoAssistente>;

/**
 * A pergunta da vez, na ordem: uma data fixa com a tarde livre, um dia acima do ritmo e um dia
 * sem nada, cada uma no primeiro dia em que vale. Só olha os dias que ainda dão para marcar, e
 * pula as que a pessoa já dispensou.
 */
export function perguntaProativa(
  contexto: Contexto,
  dispensadas: ReadonlySet<string> = new Set(),
): PerguntaProativa | null {
  const dias = diasQueAindaDaoParaMarcar(contexto.viagem, contexto.agora);
  const candidatas = [
    ...perguntasDeDataFixa(dias, contexto),
    ...perguntasDeRitmo(dias, contexto),
    ...perguntasDeDiaVazio(dias, contexto),
  ];
  return candidatas.find((pergunta) => !dispensadas.has(pergunta.id)) ?? null;
}

function perguntasDeDataFixa(dias: readonly string[], contexto: Contexto): PerguntaProativa[] {
  const hoje = diaCorrente(contexto.agora, contexto.viagem.fuso);
  return dias.flatMap((data): PerguntaProativa[] => {
    const dataFixa = DATAS_FIXAS.find((candidata) => data.endsWith(candidata.mesEDia));
    if (!dataFixa || !turnosParaDeixarLivre(data, contexto).includes("tarde")) return [];
    const texto = `${diaNoComecoDaFrase(data, hoje)} ${dataFixa.frase}. Quer que eu deixe a tarde livre para os preparativos?`;
    return [{ id: `deixar_livre:${data}`, tipo: "deixar_livre", texto, data, turno: "tarde", motivo: dataFixa.motivo }];
  });
}

function perguntasDeRitmo(dias: readonly string[], contexto: Contexto): PerguntaProativa[] {
  const { viagem } = contexto;
  const hoje = diaCorrente(contexto.agora, viagem.fuso);
  const ocupacao = montarOcupacao(contexto.atividades, contexto.bloqueados);
  const ritmo = ROTULO_RITMO[viagem.ritmo];
  return dias
    .filter((data) => passouDoRitmo(ocupacao.get(data), viagem.ritmo))
    .map((data) => ({
      id: `acima_do_ritmo:${data}`,
      tipo: "acima_do_ritmo",
      texto:
        `${diaNoComecoDaFrase(data, hoje)} está com mais programas que o seu ritmo ` +
        `(${ritmo.descricao}). Quer mover algum para o Se der tempo?`,
      data,
    }));
}

/**
 * Um programa de dia todo sozinho cabe em qualquer ritmo, como no encaixe e no rascunho: passar o
 * dia num passeio é a escolha da pessoa. Com mais alguma coisa no mesmo dia, ele conta como os
 * três turnos ocupados.
 */
function passouDoRitmo(dia: OcupacaoDia | undefined, ritmo: Ritmo): boolean {
  if (dia?.diaTodo && dia.atividades === 1) return false;
  return turnosOcupados(dia) > ritmo;
}

function perguntasDeDiaVazio(dias: readonly string[], contexto: Contexto): PerguntaProativa[] {
  const { viagem, agora } = contexto;
  const hoje = diaCorrente(agora, viagem.fuso);
  const ocupacao = montarOcupacao(contexto.atividades, contexto.bloqueados);
  // Um dia em que a noite já começou não é "vazio": é tarde demais para ele.
  return dias
    .filter((data) => diaEstaLivre(ocupacao.get(data)) && !turnoJaComecou(data, "noite", agora, viagem.fuso))
    .map((data) => ({
      id: `dia_vazio:${data}`,
      tipo: "dia_vazio",
      texto: `${diaNoComecoDaFrase(data, hoje)} está sem nada marcado. Quer uma sugestão?`,
      data,
    }));
}
