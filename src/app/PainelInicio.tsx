"use client";

import { useEffect } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { BotaoLink } from "@/componentes/Botao";
import { Carregando } from "@/componentes/Carregando";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { ErroNoAlto } from "@/componentes/ErroNoAlto";
import { GradeComLateral } from "@/componentes/GradeComLateral";
import { SemFerias } from "@/componentes/SemFerias";
import type { Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso } from "@/dominio/datas";
import { emQueDiaDasFerias, saudacao } from "@/dominio/inicio";
import { diasQueAindaDaoParaMarcar, fraseDoLugar } from "@/dominio/lugar-da-atividade";
import { diaInicial, tituloDoDia } from "@/dominio/semana";
import type { Sugestao } from "@/dominio/sugestoes";
import { turnoDeAgora } from "@/dominio/turnos";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import { useAgora } from "@/ganchos/useAgora";
import type { Falha } from "@/ganchos/falha-mais-nova";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import { useErroMaisNovo } from "@/ganchos/useErroMaisNovo";
import type { Atividade, TurnoBloqueado } from "@/repositorio/tipos";
import { IdeiasDaSuaIa } from "./assistente/IdeiasDaSuaIa";
import { PainelAssistente } from "./assistente/PainelAssistente";
import { useAssistenteDoPlano } from "./assistente/useAssistenteDoPlano";
import type { ComecoDaConversa, PerguntarAIa } from "./assistente/useConversa";
import { usePerguntarAIa } from "./assistente/usePerguntarAIa";
import { chaveDoAviso } from "./aviso-com-desfazer";
import { mensagemDeQuemEntrou, rascunhoInicial } from "./cronograma/dados-atividade";
import { GavetaNovaAtividade } from "./cronograma/GavetaNovaAtividade";
import { useGavetaNovaAtividade } from "./cronograma/useGavetaNovaAtividade";
import { SugestoesParaVoce } from "./SugestoesParaVoce";
import { TurnosDoDia } from "./TurnosDoDia";
import { useGravacoesComDesfazer } from "./useGravacoesComDesfazer";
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
  const agora = useAgora();
  const cronograma = useCronograma(agora);
  const { estado } = cronograma;
  const perguntarAIa = usePerguntarAIa(iaNoServidor);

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
      perguntarAIa={perguntarAIa}
      falhaAoSalvar={cronograma.falhaAoSalvar}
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
  falhaAoSalvar,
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
  falhaAoSalvar: Falha | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => Promise<Atividade | null>;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => Promise<Atividade | null>;
  aoVoltarComoEstava: (anterior: Atividade) => Promise<Atividade | null>;
  aoAdicionar: (novas: AtividadeEntrada[]) => Promise<Atividade[]>;
  aoDesfazerAdicionar: (ids: string[]) => Promise<boolean>;
  aoTrocar: (saiDoTurno: Atividade, entra: AtividadeEntrada) => Promise<Atividade[] | null>;
  aoBloquearTurno: (bloqueio: TurnoBloqueadoEntrada) => Promise<TurnoBloqueado | null>;
  aoDesbloquearTurno: (bloqueioId: string) => Promise<void>;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  // Antes das férias, mostra o primeiro dia; depois, o último.
  const diaMostrado = diaInicial(viagem, hoje);
  const ehHoje = diaMostrado === hoje;

  const programasDaViagem = useProgramasDaViagem(viagem, destinos);
  const { sugestoes, dispensar } = useSugestoesParaVoce(plano, agora, programasDaViagem);
  const gravacoes = useGravacoesComDesfazer(plano, {
    aoAdicionar,
    aoVoltarComoEstava,
    aoDesfazerAdicionar,
    aoDesbloquearTurno,
  });
  const { aviso, mostrarAviso, adicionarPrograma, umaGravacaoPorVez } = gravacoes;
  const erroNoAlto = useErroMaisNovo(gravacoes.falha, falhaAoSalvar);
  const gaveta = useGavetaNovaAtividade(plano, agora, aoAdicionar);
  const diasParaEscolher = diasQueAindaDaoParaMarcar(viagem, agora);

  const { conversa, acoesDasOpcoes } = useAssistenteDoPlano({
    plano,
    agora,
    programasDaViagem,
    comeco,
    perguntarAIa,
    gravacoes: { adicionarPrograma, trocar: aoTrocar, remarcar: aoRemarcar, bloquearTurno: aoBloquearTurno },
    mostrarAviso,
    mostrarErro: gravacoes.mostrarErro,
    limparAvisos: gravacoes.limpar,
    umaGravacaoPorVez,
    gravando: gravacoes.gravando,
  });

  // Quem chega pelo "Pedir sugestões" da semana vazia cai direto no assistente.
  useEffect(() => {
    if (comeco === "falta_planejar") document.getElementById("assistente")?.scrollIntoView({ block: "start" });
  }, [comeco]);

  function adicionar(sugestao: SugestaoNaTela) {
    return umaGravacaoPorVez(async () => {
      gravacoes.limpar();
      if (sugestao.origem === "catalogo") await adicionarPrograma(sugestao.programa, sugestao.lugar);
      else await remarcarAtividade(sugestao);
    });
  }

  /** O que ficou para trás ou estava no Se der tempo vai para o lugar sugerido. */
  async function remarcarAtividade({ atividade, lugar }: Sugestao<Atividade>) {
    const salva = await aoRemarcar(atividade, lugar);
    if (!salva) return; // o erro já aparece na tela
    mostrarAviso({
      desfazer: "voltar_como_estava",
      anterior: atividade,
      mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugar)}.`,
    });
  }

  // O convite das sugestões abre a gaveta já no Se der tempo: é de lá que elas vêm.
  function guardarIdeia() {
    gravacoes.esconderAviso();
    const inicial = rascunhoInicial(diaMostrado, diasParaEscolher, hoje, agora, viagem.fuso);
    gaveta.abrir({ ...inicial, quando: "se_der_tempo" });
  }

  // O marcar feita e o Salvar da gaveta entram na trava de useGravacoesComDesfazer, a mesma das
  // opções do assistente, das Sugestões para você, das Ideias da sua IA e do Desfazer: cada toque
  // confere o plano do último desenho, então, enquanto outra gravação não volta, o toque não faz
  // nada. O círculo e o Salvar ficam apagados nesse meio-tempo, e o Desfazer do aviso também,
  // enquanto eles gravam.
  function marcarFeita(atividade: Atividade, feita: boolean) {
    void umaGravacaoPorVez(async () => {
      await aoMarcarFeita(atividade, feita);
    });
  }

  /**
   * Com outra gravação voltando, nada acontece e a gaveta continua aberta. Um erro da gravação
   * passa pela trava e chega à gaveta, que continua aberta e avisa.
   */
  function salvarIdeia() {
    return umaGravacaoPorVez(async () => {
      const novaAtividade = await gaveta.salvar();
      if (!novaAtividade) return;
      const { salvas, lugar } = novaAtividade;
      mostrarAviso({ desfazer: "apagar", salvas, mensagem: mensagemDeQuemEntrou(salvas, lugar) });
    });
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

        <ErroNoAlto mensagem={erroNoAlto} />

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
            aoMarcarFeita={marcarFeita}
            travado={gravacoes.gravando}
          />
        </section>

        <PainelAssistente
          conversa={conversa}
          atividades={atividades}
          dispensados={programasDaViagem.dispensados}
          {...acoesDasOpcoes}
          noRodape={
            <IdeiasDaSuaIa
              plano={plano}
              agora={agora}
              aoAdicionar={aoAdicionar}
              aoDesfazerAdicionar={aoDesfazerAdicionar}
              umaGravacaoPorVez={umaGravacaoPorVez}
              gravando={gravacoes.gravando}
            />
          }
        />
      </div>

      <SugestoesParaVoce
        sugestoes={sugestoes}
        gravando={gravacoes.gravando}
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
        outraGravacao={gravacoes.gravando}
      />

      {aviso && (
        <AvisoDesfazer
          key={chaveDoAviso(aviso)}
          mensagem={aviso.mensagem}
          aoDesfazer={() => gravacoes.desfazer(aviso)}
          desfazerApagado={gravacoes.gravando}
          aoSumir={gravacoes.esconderAviso}
        />
      )}
    </GradeComLateral>
  );
}
