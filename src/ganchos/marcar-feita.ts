import { deveFicarParaTras } from "@/dominio/ficou-para-tras";
import type { Atividade } from "@/repositorio/tipos";

/**
 * Como a atividade fica com o toque no círculo, antes de gravar. Desmarcada num dia que já acabou,
 * volta direto para "Ficou para trás", e não para planejada. O feita_em é o do aparelho só até a
 * gravação voltar com o de verdade.
 */
export function comoFicaAoMarcar(atividade: Atividade, feita: boolean, agora: Date, fuso: string | null): Atividade {
  if (feita) return { ...atividade, estado: "feita", feita_em: agora.toISOString() };
  const desmarcada: Atividade = { ...atividade, estado: "planejada", feita_em: null };
  const diaJaAcabou = fuso !== null && deveFicarParaTras(desmarcada, agora, fuso);
  return diaJaAcabou ? { ...desmarcada, estado: "ficou_para_tras" } : desmarcada;
}

/** O que o marcar feita usa da tela: gravar e trocar a atividade mostrada. */
export type TelaDoMarcar = {
  /** Grava a atividade como ficou na tela e devolve a salva, ou null se a gravação falhou. */
  salvar: (naTela: Atividade) => Promise<Atividade | null>;
  /** Troca, sem gravar, as atividades da tela que `quem` aceita. */
  mostrarNaTela: (quem: (atividade: Atividade) => boolean, nova: Atividade) => void;
};

export type MarcarNaHora = (atividade: Atividade, naTela: Atividade, tela: TelaDoMarcar) => Promise<Atividade | null>;

/**
 * O marcar feita que muda o círculo na hora, antes de a gravação voltar: com conta, ela vai ao
 * servidor, e com a internet lenta o toque parecia não ter pegado.
 *
 * Se a gravação falhar, a atividade volta como estava, mas só se nada mais mudou nela desde o
 * toque (por isso a comparação é com o próprio objeto `naTela`, e não pelo id). Enquanto a gravação
 * não volta, outro toque na mesma atividade não faz nada: a tela e o banco poderiam terminar
 * discordando sobre a ordem dos dois. Fica fora do hook para ser testada sem desenhar a tela.
 */
export function criarMarcarNaHora(): MarcarNaHora {
  // As atividades cujo marcar feita ainda não voltou.
  const marcandoAgora = new Set<string>();

  return async (atividade, naTela, { salvar, mostrarNaTela }) => {
    if (marcandoAgora.has(atividade.id)) return null;
    marcandoAgora.add(atividade.id);
    mostrarNaTela((outra) => outra.id === atividade.id, naTela);
    try {
      const salva = await salvar(naTela);
      if (!salva) mostrarNaTela((outra) => outra === naTela, atividade);
      return salva;
    } finally {
      marcandoAgora.delete(atividade.id);
    }
  };
}
