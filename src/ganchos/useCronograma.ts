"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { Remarcacao } from "@/dominio/cronograma";
import { queFicaramParaTras } from "@/dominio/ficou-para-tras";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { motivoDoErro, type MotivoDoErroAoAbrir } from "@/repositorio/erros";
import { entradaDaAtividade } from "@/repositorio/entradas";
import { useRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import type { Atividade, PlanoAtivo, Repositorio, TurnoBloqueado } from "@/repositorio/tipos";
import { criarFalhaDasGravacoes } from "./falha-das-gravacoes";
import type { Falha } from "./falha-mais-nova";
import { comoFicaAoMarcar, criarMarcarNaHora } from "./marcar-feita";

export type PlanoCarregado = PlanoAtivo;

export type EstadoDoCronograma =
  | { situacao: "carregando" }
  | { situacao: "erro"; motivo: MotivoDoErroAoAbrir }
  | { situacao: "sem_viagem" }
  | ({ situacao: "pronto" } & PlanoCarregado);

/** Um nome novo para uma atividade. No Desfazer, cada cópia de uma série volta ao nome que tinha. */
export type MudancaDeNome = { atividade: Atividade; titulo: string };

export const ERRO_AO_SALVAR = "Não deu para salvar agora. Tente de novo.";
const ERRO_AO_DESFAZER_ADICIONAR = "Não deu para desfazer. O que entrou continua no cronograma.";
const ERRO_AO_APAGAR = "Não deu para apagar agora. Tente de novo.";
const ERRO_AO_RESTAURAR = "Não deu para desfazer. O que saiu continua apagado.";
const ERRO_AO_DESBLOQUEAR = "Não deu para desfazer. O turno continua livre de sugestões.";

/**
 * O plano da viagem ativa para o cronograma, com as ações que a tela oferece.
 * O que passou do dia sem ser feito vira "Ficou para trás" (regra das 4h): ao abrir
 * e também com a página aberta, quando o relógio (`agora`) passa das 4h.
 */
export function useCronograma(agora: Date) {
  const repositorioAtual = useRepositorio();
  const [estado, setEstado] = useState<EstadoDoCronograma>({ situacao: "carregando" });
  const [falhaAoSalvar, setFalhaAoSalvar] = useState<Falha | null>(null);
  // Mude o erro só por falhas: ela guarda o que está na tela para saber qual erro uma gravação
  // pode tirar. Cada gravação chama falhas.comecar() antes do await.
  const [falhas] = useState(() => criarFalhaDasGravacoes(setFalhaAoSalvar));

  useEffect(() => {
    let telaFechou = false;
    carregarPlano(repositorioAtual, new Date())
      .then((plano) => {
        if (telaFechou) return;
        setEstado(plano ? { situacao: "pronto", ...plano } : { situacao: "sem_viagem" });
      })
      .catch((erro) => {
        console.error("Não deu para abrir o plano salvo", erro);
        if (!telaFechou) setEstado({ situacao: "erro", motivo: motivoDoErro(erro) });
      });
    return () => {
      telaFechou = true;
    };
  }, [repositorioAtual]);

  // Com a página aberta: quando aparecer alguma atividade que já devia ter ficado para trás
  // (o relógio passou das 4h), grava a mudança. A lista de ids muda só nessa hora.
  const pendentes = estado.situacao === "pronto" ? queFicaramParaTras(estado.atividades, agora, estado.viagem.fuso) : [];
  const idsPendentes = pendentes.map((atividade) => atividade.id).join(" ");
  const lerPendentes = useEffectEvent(() => pendentes);
  useEffect(() => {
    if (!idsPendentes) return;
    let telaFechou = false;
    gravarQueFicaramParaTras(repositorioAtual, lerPendentes()).then((marcadas) => {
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
  }, [idsPendentes, repositorioAtual]);

  /**
   * Grava as mudanças de uma vez (tudo ou nada) e devolve as atividades salvas; se falhar,
   * mostra o erro e devolve null.
   */
  const salvarVarias = useCallback(async (mudancas: AtividadeEntrada[]): Promise<Atividade[] | null> => {
    const deuCerto = falhas.comecar();
    try {
      const salvas = await repositorioAtual.salvarAtividades(mudancas);
      deuCerto();
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: salvas.reduce(juntarAtividade, anterior.atividades) }
          : anterior,
      );
      return salvas;
    } catch (erro) {
      console.error("Não deu para salvar", idsDe(mudancas), erro);
      falhas.falhar(ERRO_AO_SALVAR);
      return null;
    }
  }, [repositorioAtual, falhas]);

  /** Grava uma mudança e devolve a atividade salva; se falhar, mostra o erro e devolve null. */
  const salvar = useCallback(
    async (mudanca: AtividadeEntrada) => (await salvarVarias([mudanca]))?.[0] ?? null,
    [salvarVarias],
  );

  const fuso = estado.situacao === "pronto" ? estado.viagem.fuso : null;

  /** Troca uma atividade na tela, sem gravar. */
  const mostrarNaTela = useCallback((quem: (atividade: Atividade) => boolean, nova: Atividade) => {
    setEstado((anterior) =>
      anterior.situacao === "pronto"
        ? { ...anterior, atividades: anterior.atividades.map((atividade) => (quem(atividade) ? nova : atividade)) }
        : anterior,
    );
  }, []);

  const [marcarNaHora] = useState(criarMarcarNaHora);

  /**
   * Marca como feita, ou desmarca. O círculo muda na hora e, se a gravação falhar, volta como
   * estava e o erro aparece (./marcar-feita.ts). Devolve a atividade salva, ou null quando a
   * gravação falhou ou quando o toque foi ignorado porque o anterior na mesma atividade não voltou.
   */
  const marcarFeita = useCallback(
    (atividade: Atividade, feita: boolean) =>
      marcarNaHora(atividade, comoFicaAoMarcar(atividade, feita, new Date(), fuso), {
        salvar: (naTela) => salvar(entradaDaAtividade(naTela)),
        mostrarNaTela,
      }),
    [marcarNaHora, salvar, fuso, mostrarNaTela],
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
   * Troca o nome de uma atividade, ou dela e das próximas cópias de "Repetir todo dia", tudo ou
   * nada. Cada mudança traz o próprio título: no Desfazer, cada cópia volta ao nome que tinha.
   */
  const renomear = useCallback(
    (mudancas: MudancaDeNome[]) =>
      salvarVarias(mudancas.map(({ atividade, titulo }) => ({ ...entradaDaAtividade(atividade), titulo }))),
    [salvarVarias],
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
   * Grava as atividades novas (uma, ou as cópias de "Repetir todo dia") e põe no plano. Se falhar,
   * o erro sobe para a gaveta, que mostra a mensagem e continua aberta com o que a pessoa digitou.
   */
  const adicionar = useCallback(async (novas: AtividadeEntrada[]) => {
    const deuCerto = falhas.comecar();
    const salvas = await repositorioAtual.salvarAtividades(novas);
    deuCerto();
    setEstado((anterior) =>
      anterior.situacao === "pronto" ? { ...anterior, atividades: [...anterior.atividades, ...salvas] } : anterior,
    );
    return salvas;
  }, [repositorioAtual, falhas]);

  /**
   * "E se chover?": o programa ao ar livre vai para o Se der tempo, com o turno de antes como
   * preferido, e o coberto entra no lugar dele. As duas mudanças gravam juntas (tudo ou nada).
   * Devolve as duas salvas, na mesma ordem, ou null quando falha (o erro aparece na tela).
   */
  const trocar = useCallback(
    (saiDoTurno: Atividade, entra: AtividadeEntrada) =>
      salvarVarias([
        {
          ...entradaDaAtividade(saiDoTurno),
          estado: "planejada",
          data: null,
          turno: null,
          turno_preferido: saiDoTurno.turno ?? saiDoTurno.turno_preferido,
        },
        entra,
      ]),
    [salvarVarias],
  );

  /** Deixa um turno livre: o encaixe e as sugestões passam a tratá-lo como ocupado. */
  const bloquearTurno = useCallback(async (bloqueio: TurnoBloqueadoEntrada): Promise<TurnoBloqueado | null> => {
    const deuCerto = falhas.comecar();
    try {
      const salvo = await repositorioAtual.bloquearTurno(bloqueio);
      deuCerto();
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, bloqueados: [...anterior.bloqueados.filter((outro) => outro.id !== salvo.id), salvo] }
          : anterior,
      );
      return salvo;
    } catch (erro) {
      console.error("Não deu para deixar o turno livre", bloqueio.data, bloqueio.turno, erro);
      falhas.falhar(ERRO_AO_SALVAR);
      return null;
    }
  }, [repositorioAtual, falhas]);

  /** O Desfazer de "deixar um turno livre". */
  const desbloquearTurno = useCallback(async (bloqueioId: string) => {
    const deuCerto = falhas.comecar();
    try {
      await repositorioAtual.desbloquearTurno(bloqueioId);
      deuCerto();
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, bloqueados: anterior.bloqueados.filter((bloqueio) => bloqueio.id !== bloqueioId) }
          : anterior,
      );
    } catch (erro) {
      console.error("Não deu para desfazer o turno livre", bloqueioId, erro);
      falhas.falhar(ERRO_AO_DESBLOQUEAR);
    }
  }, [repositorioAtual, falhas]);

  /** Apaga (marca apagado_em, para o Desfazer) e tira do plano. Devolve se deu certo. */
  const apagarDoPlano = useCallback(async (ids: string[], mensagemDeErro: string): Promise<boolean> => {
    const deuCerto = falhas.comecar();
    try {
      await repositorioAtual.apagarAtividades(ids);
      deuCerto();
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: anterior.atividades.filter((atividade) => !ids.includes(atividade.id)) }
          : anterior,
      );
      return true;
    } catch (erro) {
      console.error("Não deu para apagar", ids, erro);
      falhas.falhar(mensagemDeErro);
      return false;
    }
  }, [repositorioAtual, falhas]);

  /** O Desfazer do aviso: apaga o que acabou de entrar. */
  const desfazerAdicionar = useCallback(
    (ids: string[]) => apagarDoPlano(ids, ERRO_AO_DESFAZER_ADICIONAR),
    [apagarDoPlano],
  );

  /**
   * O botão de apagar: uma atividade, ou ela e as próximas cópias da série. Depois vem o aviso
   * com Desfazer, que chama restaurar.
   */
  const apagar = useCallback(
    (atividades: Atividade[]) => apagarDoPlano(idsDe(atividades), ERRO_AO_APAGAR),
    [apagarDoPlano],
  );

  /** O Desfazer do apagar: o que saiu volta para o plano como estava. */
  const restaurar = useCallback(async (atividades: Atividade[]) => {
    const deuCerto = falhas.comecar();
    try {
      await repositorioAtual.desfazerApagar(idsDe(atividades));
      deuCerto();
      const restauradas = atividades.map((atividade) => ({ ...atividade, apagado_em: null }));
      setEstado((anterior) =>
        anterior.situacao === "pronto"
          ? { ...anterior, atividades: [...anterior.atividades, ...restauradas] }
          : anterior,
      );
    } catch (erro) {
      console.error("Não deu para desfazer o apagar", idsDe(atividades), erro);
      falhas.falhar(ERRO_AO_RESTAURAR);
    }
  }, [repositorioAtual, falhas]);

  return {
    estado,
    erroAoSalvar: falhaAoSalvar?.mensagem ?? null,
    /** A mesma falha, como objeto: o Início e o Assistente comparam por ela qual é a mais nova. */
    falhaAoSalvar,
    marcarFeita,
    remarcar,
    renomear,
    voltarComoEstava,
    adicionar,
    desfazerAdicionar,
    apagar,
    restaurar,
    trocar,
    bloquearTurno,
    desbloquearTurno,
  };
}

/** Uma leitura só (planoAtivo): com conta, é uma chamada ao servidor. */
async function carregarPlano(repositorioAtual: Repositorio, agora: Date): Promise<PlanoCarregado | null> {
  const plano = await repositorioAtual.planoAtivo();
  if (!plano) return null;

  // Já ao abrir, para a tela não mostrar por um instante como planejado o que ficou para trás.
  const { viagem, atividades } = plano;
  const pendentes = queFicaramParaTras(atividades, agora, viagem.fuso);
  const marcadas = await gravarQueFicaramParaTras(repositorioAtual, pendentes);
  return { ...plano, atividades: marcadas.reduce(trocarAtividade, atividades) };
}

/** O máximo de ids que a ação de servidor aceita num pedido (MAXIMO_POR_PEDIDO, em src/servidor/acoes/plano.ts). */
const IDS_POR_GRAVACAO = 400;

/**
 * Grava "Ficou para trás" de uma vez (em lotes, se passar do máximo por pedido) e devolve as que
 * mudaram. Só o estado muda, e só das que ainda estão planejadas: uma que outro aparelho já marcou
 * como feita fica como está. Um lote que falhe não impede os outros nem a abertura do cronograma:
 * as atividades dele ficam como estavam, e a próxima abertura tenta de novo.
 */
async function gravarQueFicaramParaTras(repositorioAtual: Repositorio, atividades: Atividade[]): Promise<Atividade[]> {
  const marcadas: Atividade[] = [];
  for (let inicio = 0; inicio < atividades.length; inicio += IDS_POR_GRAVACAO) {
    const ids = idsDe(atividades.slice(inicio, inicio + IDS_POR_GRAVACAO));
    try {
      marcadas.push(...(await repositorioAtual.marcarComoFicouParaTras(ids)));
    } catch (erro) {
      console.error("Não deu para marcar como Ficou para trás", ids.length, erro);
    }
  }
  return marcadas;
}

function idsDe(atividades: readonly { id: string }[]): string[] {
  return atividades.map((atividade) => atividade.id);
}

function trocarAtividade(atividades: Atividade[], salva: Atividade): Atividade[] {
  return atividades.map((atividade) => (atividade.id === salva.id ? salva : atividade));
}

/** Troca a atividade que já estava no plano, ou acrescenta a que acabou de entrar. */
function juntarAtividade(atividades: Atividade[], salva: Atividade): Atividade[] {
  const jaEstava = atividades.some((atividade) => atividade.id === salva.id);
  return jaEstava ? trocarAtividade(atividades, salva) : [...atividades, salva];
}
