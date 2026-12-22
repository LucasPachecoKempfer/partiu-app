import type { PlanoDoNavegador, ViagemDoNavegador } from "@/esquemas/plano-do-navegador";
import type { PlanoLevado } from "@/servidor/acoes/migracao";
import type { Resultado } from "@/servidor/acoes/protegida";
import { entradaDaAtividade, entradaDaViagem } from "../entradas";
import { motivoDoErro } from "../erros";
import type { RepositorioLocal } from "../local/repositorio-local";
import type { Viagem } from "../tipos";
import { dividirEmPartes } from "./partes-do-plano";

/** As duas viagens da pergunta "Qual plano quer ver agora?". */
export type EscolhaDoPlano = { doNavegador: Viagem; daConta: Viagem };

export type DependenciasDaMigracao = {
  local: RepositorioLocal;
  /** A ação de servidor levarPlanoParaConta (src/servidor/acoes/migracao.ts). */
  levarParaConta: (plano: PlanoDoNavegador) => Promise<Resultado<PlanoLevado>>;
  /** Pergunta se a pessoa quer levar o plano deste navegador para a conta, mostrando qual conta. */
  perguntarSeLeva: (viagens: Viagem[]) => Promise<boolean>;
  /** Pergunta qual viagem a pessoa quer ver e devolve a id da escolhida. */
  perguntarQualPlano: (escolha: EscolhaDoPlano) => Promise<string>;
  ativarNaConta: (viagemId: string) => Promise<void>;
  /** O teto de cada parte; os testes usam um menor, para dividir um plano pequeno. */
  tamanhoMaximoDaParte?: number;
};

/** `nao_deu_para_ler`: o IndexedDB deste navegador não abriu, e não dá para saber se há plano. */
export type DesfechoDaMigracao = "sem_plano_no_navegador" | "ficou_no_navegador" | "levado" | "falhou" | "nao_deu_para_ler";

/**
 * Leva o plano sem conta para a conta (docs/modelo-de-dados.md, "migração do plano sem conta"):
 * 1. lê tudo o que está neste navegador; sem plano, não faz nada;
 * 2. pergunta antes, mostrando a conta: quem diz "Agora não" fica com o plano aqui, como estava;
 * 3. manda em partes de menos de 1 MB, com as mesmas ids. No banco, a migração só acrescenta o
 *    que a conta ainda não tem: mandar de novo não duplica nem grava por cima;
 * 4. só com a confirmação de todas as partes apaga a cópia do navegador; se uma falhar, guarda
 *    tudo para tentar de novo (as partes que já entraram não mudam nada na próxima vez);
 * 5. se a conta já tinha outra viagem ativa, pergunta qual a pessoa quer ver. As duas ficam
 *    guardadas, e as atividades não se misturam.
 */
export async function levarPlanoDoNavegador(dependencias: DependenciasDaMigracao): Promise<DesfechoDaMigracao> {
  const plano = await lerPlanoDoNavegador(dependencias.local);
  if (plano === "nao_deu_para_ler") return plano;
  if (!plano) return "sem_plano_no_navegador";
  if (!(await dependencias.perguntarSeLeva(plano.viagensDoNavegador))) return "ficou_no_navegador";

  const resposta = await levarEmPartes(dependencias, plano.viagens);
  if (!resposta) return "falhou";

  // Se apagar falhar, o plano sobe de novo na próxima vez, sem duplicar nem gravar por cima.
  await dependencias.local.esvaziar().catch((erro: unknown) => {
    console.error("O plano subiu, mas não deu para apagar a cópia deste navegador", erro);
  });

  const daConta = resposta.viagemAtivaDaConta;
  if (daConta && plano.ativa) {
    const escolhida = await dependencias.perguntarQualPlano({ doNavegador: plano.ativa, daConta });
    if (escolhida === plano.ativa.id) {
      // O plano já está na conta: se ativar falhar, a pessoa vê a viagem que já era a ativa, e a
      // do navegador fica guardada na conta. Não é motivo para dizer que o plano não subiu.
      await dependencias.ativarNaConta(escolhida).catch((erro: unknown) => {
        console.error("O plano subiu, mas não deu para ativar a viagem escolhida", erro);
      });
    }
  }
  return "levado";
}

/**
 * Manda as partes uma depois da outra e devolve a resposta da primeira, que diz qual viagem a conta
 * tinha ativa antes de o plano chegar (nas seguintes, ela já pode ser uma das que subiram).
 * Devolve null se alguma parte não entrou.
 */
async function levarEmPartes(dependencias: DependenciasDaMigracao, viagens: PlanoDoNavegador) {
  let primeira: PlanoLevado | null = null;
  for (const parte of dividirEmPartes(viagens, dependencias.tamanhoMaximoDaParte)) {
    const resposta = await dependencias.levarParaConta(parte).catch((erro: unknown) => {
      console.error("Não deu para levar o plano do navegador para a conta", erro);
      return null;
    });
    if (!resposta?.ok) {
      if (resposta) console.error("O servidor recusou o plano do navegador:", resposta.erro);
      return null;
    }
    primeira ??= resposta.dados;
  }
  return primeira;
}

type PlanoLido = { viagens: PlanoDoNavegador; viagensDoNavegador: Viagem[]; ativa: Viagem | null };

/**
 * Tudo o que este navegador guarda, com a viagem ativa primeiro: se a conta não tem ativa, ela vira
 * a ativa. Sem armazenamento (janela anônima), não há plano sem conta para levar. Qualquer outra
 * falha (outra aba segurando o banco, versão mais nova, dados estragados) pode estar escondendo um
 * plano, e o aviso embaixo da navbar pede para recarregar a página.
 */
async function lerPlanoDoNavegador(local: RepositorioLocal): Promise<PlanoLido | null | "nao_deu_para_ler"> {
  let viagens: Viagem[];
  try {
    viagens = await local.listarViagens();
  } catch (erro) {
    if (motivoDoErro(erro) === "armazenamento_bloqueado") return null;
    console.error("Não deu para ler o plano deste navegador", erro);
    return "nao_deu_para_ler";
  }
  if (viagens.length === 0) return null;

  const ativaPrimeiro = [...viagens].sort((primeira, segunda) => Number(segunda.ativa) - Number(primeira.ativa));
  return {
    viagens: await Promise.all(ativaPrimeiro.map((viagem) => viagemComTudo(local, viagem))),
    viagensDoNavegador: ativaPrimeiro,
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
