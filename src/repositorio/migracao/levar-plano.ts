import type { PlanoDoNavegador, ViagemDoNavegador } from "@/esquemas/plano-do-navegador";
import type { PlanoLevado } from "@/servidor/acoes/migracao";
import type { Resultado } from "@/servidor/acoes/protegida";
import { entradaDaAtividade, entradaDaViagem } from "../entradas";
import type { RepositorioLocal } from "../local/repositorio-local";
import type { Viagem } from "../tipos";

/** As duas viagens da pergunta "Qual plano quer ver agora?". */
export type EscolhaDoPlano = { doNavegador: Viagem; daConta: Viagem };

export type DependenciasDaMigracao = {
  local: RepositorioLocal;
  /** A ação de servidor levarPlanoParaConta (src/servidor/acoes/migracao.ts). */
  levarParaConta: (plano: PlanoDoNavegador) => Promise<Resultado<PlanoLevado>>;
  /** Pergunta qual viagem a pessoa quer ver e devolve a id da escolhida. */
  perguntarQualPlano: (escolha: EscolhaDoPlano) => Promise<string>;
  ativarNaConta: (viagemId: string) => Promise<void>;
};

export type DesfechoDaMigracao = "sem_plano_no_navegador" | "levado" | "falhou";

/**
 * Leva o plano sem conta para a conta (docs/modelo-de-dados.md, "migração do plano sem conta"):
 * 1. lê tudo o que está neste navegador; sem plano, não faz nada;
 * 2. manda numa chamada só, com as mesmas ids (mandar de novo não duplica);
 * 3. só com a confirmação do servidor apaga a cópia do navegador; se falhar, guarda tudo e
 *    tenta de novo no próximo carregamento da página;
 * 4. se a conta já tinha outra viagem ativa, pergunta qual a pessoa quer ver. As duas ficam
 *    guardadas, e as atividades não se misturam.
 */
export async function levarPlanoDoNavegador(dependencias: DependenciasDaMigracao): Promise<DesfechoDaMigracao> {
  const plano = await lerPlanoDoNavegador(dependencias.local);
  if (!plano) return "sem_plano_no_navegador";

  const resposta = await dependencias.levarParaConta(plano.viagens).catch((erro: unknown) => {
    console.error("Não deu para levar o plano do navegador para a conta", erro);
    return null;
  });
  if (!resposta?.ok) {
    if (resposta) console.error("O servidor recusou o plano do navegador:", resposta.erro);
    return "falhou";
  }

  // Se apagar falhar, o plano sobe de novo na próxima vez, sem duplicar nada.
  await dependencias.local.esvaziar().catch((erro: unknown) => {
    console.error("O plano subiu, mas não deu para apagar a cópia deste navegador", erro);
  });

  const daConta = resposta.dados.viagemAtivaDaConta;
  if (daConta && plano.ativa) {
    const escolhida = await dependencias.perguntarQualPlano({ doNavegador: plano.ativa, daConta });
    if (escolhida === plano.ativa.id) await dependencias.ativarNaConta(escolhida);
  }
  return "levado";
}

/** Tudo o que este navegador guarda, com a viagem ativa primeiro: se a conta não tem ativa, ela vira a ativa. */
async function lerPlanoDoNavegador(
  local: RepositorioLocal,
): Promise<{ viagens: PlanoDoNavegador; ativa: Viagem | null } | null> {
  let viagens: Viagem[];
  try {
    viagens = await local.listarViagens();
  } catch {
    return null; // sem armazenamento (janela anônima): não há plano sem conta para levar
  }
  if (viagens.length === 0) return null;

  const ativaPrimeiro = [...viagens].sort((primeira, segunda) => Number(segunda.ativa) - Number(primeira.ativa));
  return {
    viagens: await Promise.all(ativaPrimeiro.map((viagem) => viagemComTudo(local, viagem))),
    ativa: viagens.find((viagem) => viagem.ativa) ?? null,
  };
}

/** A viagem com as atividades (sem as apagadas, que só esperavam um Desfazer) e os turnos ocupados. */
async function viagemComTudo(local: RepositorioLocal, viagem: Viagem): Promise<ViagemDoNavegador> {
  const [atividades, bloqueios] = await Promise.all([
    local.listarAtividades(viagem.id),
    local.listarBloqueados(viagem.id),
  ]);
  return { viagem: entradaDaViagem(viagem), atividades: atividades.map(entradaDaAtividade), bloqueios };
}
