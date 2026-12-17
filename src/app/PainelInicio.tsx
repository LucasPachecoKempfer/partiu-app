"use client";

import { useCallback, useEffect, useState } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import { atividadeDoPrograma } from "@/catalogo/atividade-do-programa";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { BotaoLink } from "@/componentes/Botao";
import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { GradeComLateral } from "@/componentes/GradeComLateral";
import { SemFerias } from "@/componentes/SemFerias";
import type { Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso } from "@/dominio/datas";
import { emQueDiaDasFerias, saudacao } from "@/dominio/inicio";
import { novoId } from "@/dominio/ids";
import { diasQueAindaDaoParaMarcar, fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { horarioNoTurno } from "@/dominio/rascunho";
import type { LugarSugerido } from "@/dominio/reserva-de-lugares";
import { diaInicial, tituloDoDia } from "@/dominio/semana";
import type { Sugestao } from "@/dominio/sugestoes";
import { turnoDeAgora } from "@/dominio/turnos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import { useModoDoPlano } from "@/repositorio/ProvedorDoRepositorio";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import { entenderPedidoLivre } from "@/servidor/acoes/assistente";
import { PainelAssistente } from "./assistente/PainelAssistente";
import { filtroOuMotivo } from "./assistente/perguntar-a-ia";
import { useAssistenteNoInicio } from "./assistente/useAssistenteNoInicio";
import type { ComecoDaConversa, PerguntarAIa } from "./assistente/useConversa";
import { chaveDoAviso, type AvisoComDesfazer } from "./aviso-do-inicio";
import { mensagemDeQuemEntrou, rascunhoInicial } from "./cronograma/dados-atividade";
import { GavetaNovaAtividade } from "./cronograma/GavetaNovaAtividade";
import { useGavetaNovaAtividade } from "./cronograma/useGavetaNovaAtividade";
import { SugestoesParaVoce } from "./SugestoesParaVoce";
import { TurnosDoDia } from "./TurnosDoDia";
import { useProgramasDaViagem } from "./useProgramasDaViagem";
import { useSugestoesParaVoce, type SugestaoNaTela } from "./useSugestoesParaVoce";

/**
 * Abre o plano salvo e mostra o dia de hoje, ou o convite para planejar. O primeiro nome é o
 * da saudação: null sem conta ou sem nome. `destinos` são os resumos do catálogo, para achar
 * os programas do destino da viagem. `comeco` abre o assistente no "O que falta planejar?",
 * para o "Pedir sugestões" da semana vazia. `iaNoServidor` diz se o servidor tem a chave da IA
 * dos pedidos livres; ela só vale com conta, por causa do limite por pessoa.
 */
export function PainelInicio({
  primeiroNome,
  destinos,
  comeco,
  iaNoServidor,
}: {
  primeiroNome: string | null;
  destinos: ResumoDoDestino[];
  comeco: ComecoDaConversa;
  iaNoServidor: boolean;
}) {
  const modo = useModoDoPlano();
  const agora = useAgora();
  const cronograma = useCronograma(agora);
  const { estado } = cronograma;

  if (estado.situacao === "carregando") return <Carregando />;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano motivo={estado.motivo} />;
  if (estado.situacao === "sem_viagem") return <SemFerias />;
  return (
    <Inicio
      plano={estado}
      agora={agora}
      primeiroNome={primeiroNome}
      destinos={destinos}
      comeco={comeco}
      perguntarAIa={iaNoServidor && modo === "conta" ? perguntarAIaNoServidor : null}
      erroAoSalvar={cronograma.erroAoSalvar}
      aoMarcarFeita={cronograma.marcarFeita}
      aoRemarcar={cronograma.remarcar}
      aoVoltarComoEstava={cronograma.voltarComoEstava}
      aoAdicionar={cronograma.adicionar}
      aoDesfazerAdicionar={cronograma.desfazerAdicionar}
      aoTrocar={cronograma.trocar}
      aoBloquearTurno={cronograma.bloquearTurno}
      aoDesbloquearTurno={cronograma.desbloquearTurno}
    />
  );
}

/** O pedido livre que as palavras-chave não entenderam, pela ação protegida do servidor. */
const perguntarAIaNoServidor: PerguntarAIa = async (frase) => filtroOuMotivo(await entenderPedidoLivre({ frase }));

/**
 * O Início (prancha 03): a saudação, os três turnos do dia com o de agora em destaque, o
 * Assistente por regras e, na lateral, as Sugestões para você, que vêm do Ficou para trás, do
 * Se der tempo e do catálogo do destino (src/dominio/sugestoes.ts).
 */
function Inicio({
  plano,
  agora,
  primeiroNome,
  destinos,
  comeco,
  perguntarAIa,
  erroAoSalvar,
  aoMarcarFeita,
  aoRemarcar,
  aoVoltarComoEstava,
  aoAdicionar,
  aoDesfazerAdicionar,
  aoTrocar,
  aoBloquearTurno,
  aoDesbloquearTurno,
}: {
  plano: PlanoCarregado;
  agora: Date;
  primeiroNome: string | null;
  destinos: ResumoDoDestino[];
  comeco: ComecoDaConversa;
  perguntarAIa: PerguntarAIa | null;
  erroAoSalvar: string | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => Promise<Atividade | null>;
  aoVoltarComoEstava: (anterior: Atividade) => void;
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>;
  aoDesfazerAdicionar: (ids: string[]) => void;
  aoTrocar: (saiDoTurno: Atividade, entra: AtividadeEntrada) => Promise<Atividade[] | null>;
  aoBloquearTurno: (bloqueio: TurnoBloqueadoEntrada) => Promise<TurnoBloqueado | null>;
  aoDesbloquearTurno: (bloqueioId: string) => void;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  // Antes das férias, mostra o primeiro dia; depois, o último.
  const diaMostrado = diaInicial(viagem, hoje);
  const ehHoje = diaMostrado === hoje;

  const programasDaViagem = useProgramasDaViagem(viagem, destinos);
  const { sugestoes, dispensar } = useSugestoesParaVoce(plano, agora, programasDaViagem);
  const [aviso, setAviso] = useState<AvisoComDesfazer | null>(null);
  // O Adicionar de um programa do catálogo grava uma atividade nova; a falha aparece aqui.
  const [erroAoAdicionar, setErroAoAdicionar] = useState<string | null>(null);
  const esconderAviso = useCallback(() => setAviso(null), []);
  const gaveta = useGavetaNovaAtividade(plano, agora, aoAdicionar);
  const diasParaEscolher = diasQueAindaDaoParaMarcar(viagem, agora);

  const { conversa, acoesDasOpcoes } = useAssistenteNoInicio({
    plano,
    agora,
    programasDaViagem,
    comeco,
    perguntarAIa,
    gravacoes: { adicionarPrograma, trocar: aoTrocar, remarcar: aoRemarcar, bloquearTurno: aoBloquearTurno },
    mostrarAviso: setAviso,
    mostrarErro: setErroAoAdicionar,
  });

  // Quem chega pelo "Pedir sugestões" da semana vazia cai direto no assistente.
  useEffect(() => {
    if (comeco === "falta_planejar") document.getElementById("assistente")?.scrollIntoView({ block: "start" });
  }, [comeco]);

  async function adicionar(sugestao: SugestaoNaTela) {
    setAviso(null);
    setErroAoAdicionar(null);
    if (sugestao.origem === "catalogo") await adicionarPrograma(sugestao.programa, sugestao.lugar);
    else await remarcarAtividade(sugestao);
  }

  /** O que ficou para trás ou estava no Se der tempo vai para o lugar sugerido. */
  async function remarcarAtividade({ atividade, lugar }: Sugestao<Atividade>) {
    const salva = await aoRemarcar(atividade, lugar);
    if (!salva) return; // o erro já aparece na tela
    setAviso({
      desfazer: "voltar_como_estava",
      anterior: atividade,
      mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugar)}.`,
    });
  }

  /**
   * Um programa do catálogo, das sugestões ou do assistente, vira uma atividade nova, com origem
   * "sugestao"; Desfazer apaga.
   */
  async function adicionarPrograma(programa: ProgramaOuIdeia, lugar: LugarSugerido) {
    setAviso(null);
    setErroAoAdicionar(null);
    const nova = atividadeDoPrograma(
      programa,
      { ...lugar, horario: horarioNoTurno(programa, lugar.turno) },
      { id: novoId(), viagemId: viagem.id, ordem: proximaOrdem(atividades, lugar), origem: "sugestao" },
    );
    try {
      const salvas = await aoAdicionar([nova]);
      setAviso({ desfazer: "apagar", salvas, mensagem: `${programa.titulo} entrou ${fraseDoLugar(lugar)}.` });
    } catch (erro) {
      console.error("Não deu para adicionar o programa", programa.id, erro);
      setErroAoAdicionar(`Não deu para adicionar ${programa.titulo}. Tente de novo.`);
    }
  }

  // O convite das sugestões abre a gaveta já no Se der tempo: é de lá que elas vêm.
  function guardarIdeia() {
    setAviso(null);
    const inicial = rascunhoInicial(diaMostrado, diasParaEscolher, hoje, agora, viagem.fuso);
    gaveta.abrir({ ...inicial, quando: "se_der_tempo" });
  }

  async function salvarIdeia() {
    const novaAtividade = await gaveta.salvar();
    if (!novaAtividade) return;
    const { salvas, lugar } = novaAtividade;
    setAviso({ desfazer: "apagar", salvas, mensagem: mensagemDeQuemEntrou(salvas, lugar) });
  }

  function desfazer(avisoDesfeito: AvisoComDesfazer) {
    setAviso(null);
    switch (avisoDesfeito.desfazer) {
      case "voltar_como_estava":
        aoVoltarComoEstava(avisoDesfeito.anterior);
        break;
      case "apagar":
        aoDesfazerAdicionar(avisoDesfeito.salvas.map((atividade) => atividade.id));
        break;
      case "trocar":
        aoVoltarComoEstava(avisoDesfeito.anterior);
        aoDesfazerAdicionar([avisoDesfeito.nova.id]);
        break;
      case "desbloquear":
        aoDesbloquearTurno(avisoDesfeito.bloqueio.id);
        break;
    }
  }

  return (
    <GradeComLateral colunas="inicio" ocupaAAltura>
      <div className="flex flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-titulo-pagina break-words">{saudacao(agora, viagem.fuso, primeiroNome)}</h1>
            <p className="mt-1 text-corpo text-texto-suave">
              {viagem.nome_destino}. {emQueDiaDasFerias(viagem, hoje)}
            </p>
          </div>
          {/* -mx-2 tira o espaço dos lados dos botões de texto, para alinharem com a margem. */}
          <nav aria-label="Atalhos" className="-mx-2 flex gap-2">
            <BotaoLink href="/ferias" variante="texto" compacto>
              Editar férias
            </BotaoLink>
            <BotaoLink href="/cronograma" variante="texto" compacto>
              Ver a semana
            </BotaoLink>
          </nav>
        </header>

        {(erroAoAdicionar ?? erroAoSalvar) && (
          <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
            {erroAoAdicionar ?? erroAoSalvar}
          </p>
        )}

        <section aria-labelledby="titulo-dos-turnos" className="grid gap-3">
          {/* Hoje, o título é só para o leitor de tela: os cartões já dizem que é agora. */}
          <h2 id="titulo-dos-turnos" className={ehHoje ? "sr-only" : "text-titulo-cartao"}>
            {ehHoje ? "Hoje" : tituloDoDia(diaMostrado, hoje)}
            {!ehHoje && (
              <span className="ml-2 font-sans text-corpo font-medium tracking-normal text-texto-suave">
                {hoje < viagem.data_inicio ? "o primeiro dia das férias" : "o último dia das férias"}
              </span>
            )}
          </h2>
          <TurnosDoDia
            data={diaMostrado}
            atividades={atividades}
            bloqueados={bloqueados}
            turnoEmAndamento={ehHoje ? turnoDeAgora(agora, viagem.fuso) : null}
            aoMarcarFeita={aoMarcarFeita}
          />
        </section>

        <PainelAssistente
          conversa={conversa}
          atividades={atividades}
          dispensados={programasDaViagem.dispensados}
          {...acoesDasOpcoes}
        />
      </div>

      <SugestoesParaVoce
        sugestoes={sugestoes}
        aoAdicionar={adicionar}
        aoDispensar={dispensar}
        aoGuardarIdeia={guardarIdeia}
      />

      <GavetaNovaAtividade
        key={gaveta.aberturas}
        rascunho={gaveta.rascunho}
        lugar={gaveta.lugar}
        plano={plano}
        diasParaEscolher={diasParaEscolher}
        aoMudar={gaveta.mudar}
        aoFechar={gaveta.fechar}
        aoSalvar={salvarIdeia}
      />

      {aviso && (
        <AvisoDesfazer
          key={chaveDoAviso(aviso)}
          mensagem={aviso.mensagem}
          aoDesfazer={() => desfazer(aviso)}
          aoSumir={esconderAviso}
        />
      )}
    </GradeComLateral>
  );
}
