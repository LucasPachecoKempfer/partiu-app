"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { Remarcacao } from "@/dominio/cronograma";
import { deveFicarParaTras, queFicaramParaTras } from "@/dominio/ficou-para-tras";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { repositorio } from "@/repositorio";
import type { Atividade, TurnoBloqueado, Viagem } from "@/repositorio/tipos";

export type PlanoCarregado = { viagem: Viagem; atividades: Atividade[]; bloqueados: TurnoBloqueado[] };

export type EstadoDoCronograma =
  | { situacao: "carregando" }
  | { situacao: "erro" }
  | { situacao: "sem_viagem" }
  | ({ situacao: "pronto" } & PlanoCarregado);

export const ERRO_AO_SALVAR = "Não deu para salvar agora. Tente de novo.";
const ERRO_AO_DESFAZER_ADICIONAR = "Não deu para desfazer. A atividade continua no cronograma.";
const ERRO_AO_APAGAR = "Não deu para apagar agora. Tente de novo.";
const ERRO_AO_RESTAURAR = "Não deu para desfazer. A atividade continua apagada.";

/**
 * O plano da viagem ativa para o cronograma, com as ações que a tela oferece.
 * O que passou do dia sem ser feito vira "Ficou para trás" (regra das 4h): ao abrir
 * e também com a página aberta, quando o relógio (`agora`) passa das 4h.
 */
export function useCronograma(agora: Date) {
  const [estado, setEstado] = useState<EstadoDoCronograma>({ situacao: "carregando" });
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);

  useEffect(() => {
    let telaFechou = false;
    carregarPlano(new Date())
      .then((plano) => {
        if (telaFechou) return;
        setEstado(plano ? { situacao: "pronto", ...plano } : { situacao: "sem_viagem" });
      })
      .catch((erro) => {
        console.error("Não deu para abrir o plano salvo", erro);
        if (!telaFechou) setEstado({ situacao: "erro" });
      });
    return () => {
      telaFechou = true;
    };
  }, []);

  // Com a página aberta: quando aparecer alguma atividade que já devia ter ficado para trás
  // (o relógio passou das 4h), grava a mudança. A lista de ids muda só nessa hora.
  const pendentes = estado.situacao === "pronto" ? queFicaramParaTras(estado.atividades, agora, estado.viagem.fuso) : [];
  const idsPendentes = pendentes.map((atividade) => atividade.id).join(" ");
  const lerPendentes = useEffectEvent(() => pendentes);
  useEffect(() => {
    if (!idsPendentes) return;
    let telaFechou = false;
    marcarComoFicouParaTras(lerPendentes()).then((marcadas) => {
      if (telaFechou) return;
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: marcadas.reduce(trocarAtividade, anterior.atividades) }
          : anterior,
      );
    });
    return () => {
      telaFechou = true;
    };
  }, [idsPendentes]);

  /** Grava a mudança e devolve a atividade salva; se falhar, mostra o erro e devolve null. */
  const salvar = useCallback(async (mudanca: AtividadeEntrada): Promise<Atividade | null> => {
    try {
      const salva = await repositorio().salvarAtividade(mudanca);
      setErroAoSalvar(null);
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: trocarAtividade(anterior.atividades, salva) }
          : anterior,
      );
      return salva;
    } catch (erro) {
      console.error("Não deu para salvar a atividade", erro);
      setErroAoSalvar(ERRO_AO_SALVAR);
      return null;
    }
  }, []);

  const fuso = estado.situacao === "pronto" ? estado.viagem.fuso : null;

  /**
   * Marca como feita, ou desmarca. Desmarcada num dia que já acabou, volta direto
   * para "Ficou para trás", e não para planejada.
   */
  const marcarFeita = useCallback(
    (atividade: Atividade, feita: boolean) => {
      const desmarcada = { ...atividade, estado: "planejada" as const };
      const diaJaAcabou = fuso !== null && deveFicarParaTras(desmarcada, new Date(), fuso);
      const estadoNovo = feita ? "feita" : diaJaAcabou ? "ficou_para_tras" : "planejada";
      return salvar({ ...entradaDaAtividade(atividade), estado: estadoNovo });
    },
    [salvar, fuso],
  );

  /**
   * Leva a atividade para um dia e turno: o lugar que o cartão Ficou para trás achou, ou o turno
   * livre sugerido para um item do Se der tempo. Sem lugar (null), vai para Se der tempo.
   */
  const remarcar = useCallback(
    (atividade: Atividade, destino: Remarcacao | null) =>
      salvar({
        ...entradaDaAtividade(atividade),
        estado: "planejada",
        data: destino?.data ?? null,
        turno: destino?.turno ?? null,
        turno_preferido: destino ? atividade.turno_preferido : (atividade.turno ?? atividade.turno_preferido),
      }),
    [salvar],
  );

  /**
   * O Desfazer de uma sugestão aceita no Início: grava de novo a versão de antes, então o item
   * volta para onde estava (Se der tempo ou Ficou para trás), com o mesmo turno preferido.
   */
  const voltarComoEstava = useCallback(
    (anterior: Atividade) => salvar(entradaDaAtividade(anterior)),
    [salvar],
  );

  /**
   * Grava uma atividade nova e põe no plano. Se falhar, o erro sobe para a gaveta,
   * que mostra a mensagem e continua aberta com o que a pessoa digitou.
   */
  const adicionar = useCallback(async (nova: AtividadeEntrada) => {
    const salva = await repositorio().salvarAtividade(nova);
    setErroAoSalvar(null);
    setEstado((anterior) =>
      anterior.situacao === "pronto" ? { ...anterior, atividades: [...anterior.atividades, salva] } : anterior,
    );
    return salva;
  }, []);

  /** Apaga (marca apagado_em, para o Desfazer) e tira do plano. Devolve se deu certo. */
  const apagarDoPlano = useCallback(async (id: string, mensagemDeErro: string): Promise<boolean> => {
    try {
      await repositorio().apagarAtividade(id);
      setErroAoSalvar(null);
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: anterior.atividades.filter((atividade) => atividade.id !== id) }
          : anterior,
      );
      return true;
    } catch (erro) {
      console.error("Não deu para apagar a atividade", id, erro);
      setErroAoSalvar(mensagemDeErro);
      return false;
    }
  }, []);

  /** O Desfazer do aviso: apaga a que acabou de entrar. */
  const desfazerAdicionar = useCallback(
    (id: string) => apagarDoPlano(id, ERRO_AO_DESFAZER_ADICIONAR),
    [apagarDoPlano],
  );

  /** O botão de apagar da atividade. Depois dele vem o aviso com Desfazer, que chama restaurar. */
  const apagar = useCallback(
    (atividade: Atividade) => apagarDoPlano(atividade.id, ERRO_AO_APAGAR),
    [apagarDoPlano],
  );

  /** O Desfazer do apagar: a atividade volta para o plano como estava. */
  const restaurar = useCallback(async (atividade: Atividade) => {
    try {
      await repositorio().desfazerApagar(atividade.id);
      setErroAoSalvar(null);
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: [...anterior.atividades, { ...atividade, apagado_em: null }] }
          : anterior,
      );
    } catch (erro) {
      console.error("Não deu para desfazer o apagar", atividade.id, erro);
      setErroAoSalvar(ERRO_AO_RESTAURAR);
    }
  }, []);

  return {
    estado,
    erroAoSalvar,
    marcarFeita,
    remarcar,
    voltarComoEstava,
    adicionar,
    desfazerAdicionar,
    apagar,
    restaurar,
  };
}

async function carregarPlano(agora: Date): Promise<PlanoCarregado | null> {
  const repositorioAtual = repositorio();
  const viagem = await repositorioAtual.viagemAtiva();
  if (!viagem) return null;

  const [atividades, bloqueados] = await Promise.all([
    repositorioAtual.listarAtividades(viagem.id),
    repositorioAtual.listarBloqueados(viagem.id),
  ]);
  // Já ao abrir, para a tela não mostrar por um instante como planejado o que ficou para trás.
  const marcadas = await marcarComoFicouParaTras(queFicaramParaTras(atividades, agora, viagem.fuso));
  return { viagem, atividades: marcadas.reduce(trocarAtividade, atividades), bloqueados };
}

/**
 * Grava "Ficou para trás" em cada uma e devolve as que deram certo.
 * Uma que falhe não impede as outras nem a abertura do cronograma: fica como estava.
 */
async function marcarComoFicouParaTras(atividades: Atividade[]): Promise<Atividade[]> {
  const marcadas: Atividade[] = [];
  for (const atividade of atividades) {
    try {
      marcadas.push(
        await repositorio().salvarAtividade({ ...entradaDaAtividade(atividade), estado: "ficou_para_tras" }),
      );
    } catch (erro) {
      console.error("Não deu para marcar como Ficou para trás", atividade.id, erro);
    }
  }
  return marcadas;
}

/** Tira os campos que o repositório controla; o esquema .strict() recusaria. */
function entradaDaAtividade(atividade: Atividade): AtividadeEntrada {
  const { feita_em, criado_em, atualizado_em, apagado_em, ...entrada } = atividade;
  return entrada;
}

function trocarAtividade(atividades: Atividade[], salva: Atividade): Atividade[] {
  return atividades.map((atividade) => (atividade.id === salva.id ? salva : atividade));
}
