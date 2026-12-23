import { novoId } from "@/dominio/ids";
import { MENSAGEM_DO_PROBLEMA, problemaNasDatas } from "@/dominio/periodo";
import { FUSO_PADRAO } from "@/dominio/tipos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { AvisoDeEntrar } from "@/esquemas/conta";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemEntrada } from "@/esquemas/viagem";
import { SessaoAcabou } from "@/repositorio/erros";
import type { Repositorio, Viagem } from "@/repositorio/tipos";
import type { DestinoEscolhido } from "./destino-escolhido";

/**
 * O que o formulário de férias guarda enquanto a pessoa preenche. Tem o formato da viagem,
 * mas as datas podem estar vazias (""): confira com datasSaoValidas antes de calcular com elas.
 */
export type RascunhoDasFerias = ViagemEntrada;

export type ErrosFerias = { destino?: string; datas?: string };

/** Qual gravação falhou: a das férias, ou a do rascunho, que vem depois delas. */
export type FalhaAoSalvar = "ferias" | "rascunho";

type OpcoesDoSalvar = {
  feriasJaSalvas: boolean;
  aoPerderASessao: (aviso: AvisoDeEntrar) => void;
};

/**
 * Com conta, a sessão que acaba no meio do Salvar leva para Entrar, e o aviso de lá diz o que não
 * entrou. Sem isso, quem perdia só o rascunho entrava de novo, encontrava as férias salvas e não
 * sabia que o rascunho tinha se perdido.
 *
 * A gravação recusada sem sessão não gravou nada. Mas, tentando o rascunho de novo, a tentativa
 * anterior pode ter gravado sem a resposta chegar (PainelDoRascunho), então o aviso não afirma que
 * ele não entrou: pede para conferir o cronograma.
 */
export function avisoQuandoASessaoAcaba(falha: FalhaAoSalvar, feriasJaSalvas: boolean): AvisoDeEntrar {
  if (falha === "ferias") return "ferias-nao-entraram";
  return feriasJaSalvas ? "rascunho-talvez-nao-entrou" : "rascunho-nao-entrou";
}

/**
 * O formulário abre com a viagem salva, ou em branco para uma viagem nova. O destino escolhido
 * na tela Destinos entra por cima do que estava salvo; só grava no "Salvar férias".
 */
export function rascunhoInicial(viagem: Viagem | null, escolhido: DestinoEscolhido | null = null): RascunhoDasFerias {
  const rascunho = rascunhoSalvoOuEmBranco(viagem);
  if (!escolhido) return rascunho;
  return {
    ...rascunho,
    destino_id: escolhido.destino_id,
    nome_destino: escolhido.nome_destino,
    fuso: escolhido.fuso ?? rascunho.fuso,
  };
}

function rascunhoSalvoOuEmBranco(viagem: Viagem | null): RascunhoDasFerias {
  if (viagem) {
    // Tudo menos os campos que o repositório controla (o esquema .strict() recusaria).
    const { ativa, criado_em, atualizado_em, ...rascunho } = viagem;
    return rascunho;
  }
  return {
    id: novoId(),
    destino_id: null,
    nome_destino: "",
    fuso: FUSO_PADRAO,
    data_inicio: "",
    data_fim: "",
    quem_vai: null,
    ritmo: 2,
    gostos: [],
  };
}

/** As mensagens que a pessoa vê. O esquema Zod confere de novo na hora de gravar. */
export function validarFerias(rascunho: RascunhoDasFerias): ErrosFerias {
  const erros: ErrosFerias = {};
  if (!rascunho.nome_destino.trim()) erros.destino = "Diga para onde vocês vão.";

  const problema = problemaNasDatas(rascunho.data_inicio, rascunho.data_fim);
  if (problema) erros.datas = MENSAGEM_DO_PROBLEMA[problema];

  return erros;
}

export function temErros(erros: ErrosFerias): boolean {
  return Boolean(erros.destino || erros.datas);
}

/**
 * Grava as férias e, depois delas, as atividades do rascunho (lista vazia: só as férias).
 * Devolve o que falhou, ou null quando entrou tudo.
 *
 * `feriasJaSalvas`: uma tentativa anterior gravou as férias e falhou só no rascunho. A tela
 * travou o formulário desde então, e tentar de novo grava só o rascunho: uma falha nas férias
 * agora diria que elas não foram salvas, e destravaria um rascunho que pode já ter entrado.
 *
 * `aoPerderASessao`: roda quando a gravação que falhou foi recusada porque a sessão acabou
 * (SessaoAcabou), antes de devolver a falha. Recebe o aviso de Entrar que diz o que não entrou.
 */
export async function gravarFerias(
  repositorio: Pick<Repositorio, "salvarViagem" | "salvarAtividades">,
  ferias: RascunhoDasFerias,
  bloqueios: TurnoBloqueadoEntrada[],
  atividades: AtividadeEntrada[],
  { feriasJaSalvas, aoPerderASessao }: OpcoesDoSalvar,
): Promise<FalhaAoSalvar | null> {
  /** Registra o erro e devolve a parte que falhou; sem sessão, chama aoPerderASessao antes. */
  function falhou(falha: FalhaAoSalvar, mensagem: string, erro: unknown): FalhaAoSalvar {
    console.error(mensagem, erro);
    if (erro instanceof SessaoAcabou) aoPerderASessao(avisoQuandoASessaoAcaba(falha, feriasJaSalvas));
    return falha;
  }

  if (!feriasJaSalvas) {
    try {
      // Viagem e turnos ocupados numa gravação só: ou entra tudo, ou nada.
      await repositorio.salvarViagem(ferias, bloqueios);
    } catch (erro) {
      return falhou("ferias", "Não deu para salvar as férias", erro);
    }
  }
  if (atividades.length === 0) return null;
  try {
    // Depois da viagem, porque as atividades apontam para ela. Se esta parte falhar, as férias
    // já estão salvas, e tentar de novo grava as mesmas atividades, com as mesmas ids.
    await repositorio.salvarAtividades(atividades);
  } catch (erro) {
    return falhou("rascunho", "As férias foram salvas, mas o rascunho não", erro);
  }
  return null;
}
