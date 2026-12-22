import { levarPlanoParaConta } from "@/servidor/acoes/migracao";
import { criarRepositorioLocal, type RepositorioLocal } from "../local/repositorio-local";
import { ACOES_DO_PLANO } from "../remoto/acoes-do-plano";
import { levarPlanoDoNavegador, type DesfechoDaMigracao } from "./levar-plano";
import { criarObservavel } from "./observavel";
import { perguntarQualPlano } from "./pergunta-qual-plano";
import { perguntarSeLeva } from "./pergunta-se-leva";

/**
 * O que aconteceu com o plano deste navegador nesta página, para o aviso embaixo da navbar
 * (src/componentes/AvisoDoPlanoNoNavegador.tsx): ficou aqui porque a pessoa disse "Agora não",
 * não deu para levar, ou não deu nem para ler o que este navegador guarda. Null quando não há
 * nada a avisar.
 */
export type SituacaoDoPlanoNoNavegador = "ficou_no_navegador" | "falhou" | "nao_deu_para_ler" | null;

const situacao = criarObservavel<SituacaoDoPlanoNoNavegador>(null);
export const situacaoDoPlanoNoNavegador = situacao.ler;
export const assinarSituacaoDoPlano = situacao.assinar;

let local: RepositorioLocal | null = null;
let emAndamento: Promise<DesfechoDaMigracao> | null = null;
/** Já perguntou, levou ou falhou nesta página: as próximas leituras não tentam de novo sozinhas. */
let encerradaNestaPagina = false;
/** A pessoa pediu para levar pelo aviso: não pergunta de novo nesta página. */
let jaAceitou = false;

/**
 * Roda antes de cada leitura com conta (o repositório remoto espera por ela): se ainda há plano
 * sem conta neste navegador, pergunta se leva, leva para a conta e, se for preciso, pergunta qual
 * viagem ver. Assim a tela já abre com o plano que subiu. Sem plano no navegador, é só uma leitura
 * rápida do IndexedDB.
 *
 * Leituras ao mesmo tempo esperam a mesma migração. Depois do primeiro desfecho, as leituras desta
 * página não tentam de novo: perguntar a cada troca de aba cansaria, e uma falha se repetiria (o
 * limite é de poucas por hora). O aviso embaixo da navbar oferece tentar de novo.
 */
export async function prepararPlanoDaConta(): Promise<void> {
  if (encerradaNestaPagina) return;
  await levarUmaVez();
}

/**
 * "Levar para a conta" ou "Tentar de novo", no aviso: leva sem perguntar outra vez e, se deu
 * certo, recarrega a página, para as telas lerem o plano que subiu.
 */
export async function levarAgora(): Promise<void> {
  jaAceitou = true;
  if ((await levarUmaVez()) === "levado") window.location.reload();
}

function levarUmaVez(): Promise<DesfechoDaMigracao> {
  emAndamento ??= levarPlanoDoNavegador({
    local: (local ??= criarRepositorioLocal()),
    levarParaConta: levarPlanoParaConta,
    perguntarSeLeva: (viagens) => (jaAceitou ? Promise.resolve(true) : perguntarSeLeva(viagens)),
    perguntarQualPlano,
    ativarNaConta,
  })
    .catch((erro: unknown): DesfechoDaMigracao => {
      // Nunca segura a leitura: a tela abre com o que está na conta.
      console.error("Erro ao preparar o plano da conta", erro);
      return "falhou";
    })
    .then((desfecho) => {
      encerradaNestaPagina = true;
      situacao.mudar(desfecho === "sem_plano_no_navegador" || desfecho === "levado" ? null : desfecho);
      return desfecho;
    })
    .finally(() => {
      emAndamento = null;
    });
  return emAndamento;
}

async function ativarNaConta(viagemId: string) {
  const resultado = await ACOES_DO_PLANO.ativarViagem(viagemId);
  if (!resultado.ok) throw new Error(resultado.erro);
}
