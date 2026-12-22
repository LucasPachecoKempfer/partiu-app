import { contaNoPlano } from "@/dominio/plano";
import type { Atividade } from "@/repositorio/tipos";
import type { OpcaoNaTela } from "./OpcoesDaConversa";

/** A atividade que entrou no plano a partir deste programa, se entrou. */
export function veioDoPrograma(programa: { id: string }, atividades: readonly Atividade[]): Atividade | undefined {
  return atividades.find((atividade) => atividade.sugestao_id === programa.id && contaNoPlano(atividade));
}

/**
 * A pessoa pediu este programa pelo nome. Ele aparece mesmo que ela o tenha dispensado antes com
 * Agora não, porque acabou de pedir por ele, e aparece sem o x.
 */
export function pediuPeloNome(opcao: OpcaoNaTela): boolean {
  return opcao.tipo === "programa" && opcao.filtro.programaId === opcao.programa.id;
}

/** O x some com o programa da lista; o que já foi adicionado continua, marcado. */
export function opcoesVisiveis(
  opcoes: readonly OpcaoNaTela[],
  atividades: readonly Atividade[],
  dispensados: ReadonlySet<string>,
): OpcaoNaTela[] {
  return opcoes.filter(
    (opcao) =>
      opcao.tipo === "mover" ||
      pediuPeloNome(opcao) ||
      !dispensados.has(opcao.programa.id) ||
      veioDoPrograma(opcao.programa, atividades) !== undefined,
  );
}
