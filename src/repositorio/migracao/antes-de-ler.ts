import { levarPlanoParaConta } from "@/servidor/acoes/migracao";
import { criarRepositorioLocal, type RepositorioLocal } from "../local/repositorio-local";
import { ACOES_DO_PLANO } from "../remoto/acoes-do-plano";
import { levarPlanoDoNavegador } from "./levar-plano";
import { perguntarQualPlano } from "./pergunta-qual-plano";

let local: RepositorioLocal | null = null;
let emAndamento: Promise<void> | null = null;
let falhouNestaPagina = false;

/**
 * Roda antes de cada leitura com conta (o repositório remoto espera por ela): se ainda há plano
 * sem conta neste navegador, leva para a conta e, se for preciso, pergunta qual viagem ver. Assim
 * a tela já abre com o plano que subiu. Sem plano no navegador, é só uma leitura rápida do IndexedDB.
 *
 * Leituras ao mesmo tempo esperam a mesma migração. Se ela falhar, não tenta de novo nesta página
 * (o limite é de 5 por hora): a próxima tentativa é no próximo carregamento.
 */
export function prepararPlanoDaConta(): Promise<void> {
  if (falhouNestaPagina) return Promise.resolve();
  emAndamento ??= levarPlanoDoNavegador({
    local: (local ??= criarRepositorioLocal()),
    levarParaConta: levarPlanoParaConta,
    perguntarQualPlano,
    ativarNaConta,
  })
    .then((desfecho) => {
      falhouNestaPagina = desfecho === "falhou";
    })
    .catch((erro: unknown) => {
      // Nunca segura a leitura: a tela abre com o que está na conta.
      falhouNestaPagina = true;
      console.error("Erro ao preparar o plano da conta", erro);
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
