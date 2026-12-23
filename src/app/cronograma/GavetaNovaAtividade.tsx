"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BolinhaCategoria } from "@/componentes/BolinhaCategoria";
import { Botao } from "@/componentes/Botao";
import { ESTILO_CAMPO, ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { Gaveta } from "@/componentes/Gaveta";
import { Icone, type NomeIcone } from "@/componentes/Icone";
import { OpcaoPilula } from "@/componentes/Opcao";
import { Segmentos, type OpcaoSegmento } from "@/componentes/Segmentos";
import { dataComDiaDaSemana, nomeDoDia } from "@/dominio/datas";
import { AVISO_SEM_TURNO } from "@/dominio/encaixe";
import { avisoDoLugar, fraseDoLugar, type LugarDaAtividade } from "@/dominio/lugar-da-atividade";
import { avisoDaRepeticao, lugaresDaRepeticao } from "@/dominio/repetir";
import { CATEGORIAS, ROTULO_CATEGORIA, ROTULO_TURNO, TURNOS, type Duracao, type Turno } from "@/dominio/tipos";
import { turnoDoHorario } from "@/dominio/turnos";
import { ERRO_AO_SALVAR, type PlanoCarregado } from "@/ganchos/useCronograma";
import {
  pediuParaRepetir,
  temErros,
  validarRascunho,
  type ErrosAtividade,
  type ModoQuando,
  type RascunhoAtividade,
} from "./dados-atividade";

const ID_FORMULARIO = "nova-atividade";
const ID_TITULO = "nova-atividade-titulo";
const ID_HORARIO = "nova-atividade-horario";
const AVISO_SEM_REPETIR = "Entra uma vez só, sem repetir.";

const OPCOES_QUANDO: OpcaoSegmento<ModoQuando>[] = [
  { valor: "escolho", rotulo: "Eu escolho o dia" },
  { valor: "encaixa", rotulo: "O Partiu encaixa" },
  { valor: "se_der_tempo", rotulo: "Se der tempo" },
];

const OPCOES_DURACAO: OpcaoSegmento<Duracao>[] = [
  { valor: "rapidinho", rotulo: "Rapidinho" },
  { valor: "turno_todo", rotulo: "O turno todo" },
  { valor: "dia_todo", rotulo: "O dia todo" },
];

const OPCOES_TURNO: OpcaoSegmento<Turno>[] = TURNOS.map((turno) => ({
  valor: turno,
  rotulo: ROTULO_TURNO[turno],
  icone: turno,
}));

// No Se der tempo o turno é só uma preferência, e "Qualquer" é não ter preferência (null).
// Sem ícones: com quatro opções, eles não cabem na largura do celular.
const QUALQUER_TURNO = "qualquer";
const OPCOES_TURNO_PREFERIDO: OpcaoSegmento<Turno | typeof QUALQUER_TURNO>[] = [
  { valor: QUALQUER_TURNO, rotulo: "Qualquer" },
  ...TURNOS.map((turno) => ({ valor: turno, rotulo: ROTULO_TURNO[turno] })),
];

/**
 * Gaveta "Nova atividade" (pranchas 07 e 08). O rascunho mora no cronograma, que mostra
 * onde a atividade vai entrar enquanto a pessoa preenche. Nada é gravado antes do Salvar.
 */
export function GavetaNovaAtividade({
  rascunho,
  lugar,
  plano,
  diasParaEscolher,
  aoMudar,
  aoFechar,
  aoSalvar,
  outraGravacao = false,
}: {
  /** null: gaveta fechada. */
  rascunho: RascunhoAtividade | null;
  lugar: LugarDaAtividade;
  plano: PlanoCarregado;
  /** De hoje até a volta (diasQueAindaDaoParaMarcar). Vazio depois das férias. */
  diasParaEscolher: string[];
  aoMudar: (rascunho: RascunhoAtividade) => void;
  aoFechar: () => void;
  /** Grava e fecha a gaveta. Se falhar, lança o erro e a gaveta continua aberta. */
  aoSalvar: () => Promise<void>;
  /**
   * No Início, outra gravação da tela (assistente, Sugestões para você, marcar feita, Desfazer)
   * ainda não voltou: o Salvar fica apagado até ela voltar, para a gaveta conferir o plano já com
   * ela. O Cronograma não tem essa trava e deixa o padrão, false.
   */
  outraGravacao?: boolean;
}) {
  const [erros, setErros] = useState<ErrosAtividade>({});
  const [salvando, setSalvando] = useState(false);
  const [falhouAoSalvar, setFalhouAoSalvar] = useState(false);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!rascunho) return;
    const encontrados = validarRascunho(rascunho);
    setErros(encontrados);
    if (temErros(encontrados)) {
      document.getElementById(encontrados.titulo ? ID_TITULO : ID_HORARIO)?.focus();
      return;
    }

    setSalvando(true);
    setFalhouAoSalvar(false);
    try {
      await aoSalvar();
    } catch (erro) {
      console.error("Não deu para salvar a atividade nova", erro);
      setFalhouAoSalvar(true);
    } finally {
      // Se deu certo, a gaveta já fechou. Se falhou, ela continua aberta para tentar de novo. E se
      // a trava do Início segurou o toque, nada foi gravado: o Salvar volta a aceitar o toque, em
      // vez de ficar apagado para sempre.
      setSalvando(false);
    }
  }

  return (
    <Gaveta
      aberta={rascunho !== null}
      aoFechar={aoFechar}
      titulo="Nova atividade"
      travada={salvando}
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Botao>
          <Botao type="submit" form={ID_FORMULARIO} disabled={salvando || outraGravacao}>
            {rotuloDoSalvar(salvando, rascunho !== null && lugar === null)}
          </Botao>
        </>
      }
    >
      {rascunho && (
        <form id={ID_FORMULARIO} onSubmit={salvar} noValidate className="flex flex-col gap-5">
          <CamposDaAtividade
            rascunho={rascunho}
            lugar={lugar}
            plano={plano}
            diasParaEscolher={diasParaEscolher}
            erros={erros}
            aoMudar={(mudanca) => {
              aoMudar(mudanca);
              // A mensagem some quando a pessoa mexe; o Salvar confere de novo.
              setErros({});
            }}
          />
          {falhouAoSalvar && (
            <p role="alert" className="rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
              {ERRO_AO_SALVAR}
            </p>
          )}
        </form>
      )}
    </Gaveta>
  );
}

/** O Salvar diz para onde a atividade vai e, enquanto grava, que está salvando. */
function rotuloDoSalvar(salvando: boolean, vaiParaSeDerTempo: boolean): string {
  if (salvando) return "Salvando…";
  return vaiParaSeDerTempo ? "Salvar no Se der tempo" : "Salvar no cronograma";
}

function CamposDaAtividade({
  rascunho,
  lugar,
  plano,
  diasParaEscolher,
  erros,
  aoMudar,
}: {
  rascunho: RascunhoAtividade;
  lugar: LugarDaAtividade;
  plano: PlanoCarregado;
  diasParaEscolher: string[];
  erros: ErrosAtividade;
  aoMudar: (rascunho: RascunhoAtividade) => void;
}) {
  function mudar<Campo extends keyof RascunhoAtividade>(campo: Campo, valor: RascunhoAtividade[Campo]) {
    aoMudar({ ...rascunho, [campo]: valor });
  }

  // O horário decide o turno (até 11h59 Manhã, até 18h59 Tarde, depois Noite): o turno acompanha.
  function mudarHorario(horario: string) {
    aoMudar({ ...rascunho, horario, turno: horario ? turnoDoHorario(horario) : rascunho.turno });
  }

  const escolhendoODia = rascunho.quando === "escolho";
  const seDerTempo = rascunho.quando === "se_der_tempo";
  const diaTodo = rascunho.duracao === "dia_todo";
  const aviso = avisoDoQuando(rascunho, lugar, plano);

  return (
    <>
      <div>
        <label htmlFor={ID_TITULO} className={ESTILO_TITULO_PERGUNTA}>
          O que você vai fazer?
        </label>
        <input
          id={ID_TITULO}
          data-foco-inicial
          value={rascunho.titulo}
          onChange={(evento) => mudar("titulo", evento.target.value)}
          maxLength={120}
          placeholder="Almoço no Bar Urca"
          aria-invalid={Boolean(erros.titulo)}
          aria-describedby={erros.titulo ? "erro-titulo" : undefined}
          className={ESTILO_CAMPO}
        />
        <MensagemDeErro id="erro-titulo" texto={erros.titulo} />
      </div>

      {/* Depois das férias não há dia para escolher: só sobra o Se der tempo. */}
      {diasParaEscolher.length > 0 && (
        <Segmentos
          titulo="Quando?"
          nome="quando"
          opcoes={OPCOES_QUANDO}
          valor={rascunho.quando}
          aoMudar={(quando) => mudar("quando", quando)}
        />
      )}

      {rascunho.quando === "encaixa" && (
        <ResultadoDoEncaixe lugar={lugar} repetirMarcado={pediuParaRepetir(rascunho)} />
      )}
      {seDerTempo && <ExplicacaoDoSeDerTempo />}

      {/* Quem fica no Se der tempo não tem dia, e sem dia um horário não diz nada. */}
      {!seDerTempo && (
        <div className="grid gap-3 sm:grid-cols-2">
          {escolhendoODia && (
            <CampoDia
              dias={diasParaEscolher}
              valor={rascunho.data}
              aoMudar={(data) => mudar("data", data)}
            />
          )}
          <CampoHorario valor={rascunho.horario} aoMudar={mudarHorario} erro={erros.horario} />
        </div>
      )}

      <Segmentos
        titulo="Quanto tempo leva?"
        nome="duracao"
        opcoes={OPCOES_DURACAO}
        valor={rascunho.duracao}
        aoMudar={(duracao) => mudar("duracao", duracao)}
        descricao={diaTodo ? textoDoDiaTodo(lugar) : undefined}
      />

      {escolhendoODia && !diaTodo && (
        <Segmentos
          titulo="Turno"
          nome="turno"
          opcoes={OPCOES_TURNO}
          valor={rascunho.turno}
          aoMudar={(turno) => mudar("turno", turno)}
        />
      )}

      {seDerTempo && !diaTodo && (
        <Segmentos
          titulo="Turno preferido"
          nome="turno-preferido"
          opcoes={OPCOES_TURNO_PREFERIDO}
          valor={rascunho.turnoPreferido ?? QUALQUER_TURNO}
          aoMudar={(turno) => mudar("turnoPreferido", turno === QUALQUER_TURNO ? null : turno)}
        />
      )}

      {aviso && (
        <p
          role="status"
          className={`-mt-3 rounded-cartao px-4 py-3 text-menor font-semibold ${aviso.temConflito ? "bg-coral-claro text-coral-texto" : "bg-mar-claro text-mar"}`}
        >
          {aviso.texto}
        </p>
      )}

      <CampoComIcone id="nova-atividade-local" rotulo="Onde" opcional icone="local">
        <input
          id="nova-atividade-local"
          value={rascunho.local}
          onChange={(evento) => mudar("local", evento.target.value)}
          maxLength={200}
          placeholder="Bairro, endereço ou nome do lugar"
          className={`${ESTILO_CAMPO} pl-11`}
        />
      </CampoComIcone>

      <MaisOpcoes rascunho={rascunho} mudar={mudar} />
    </>
  );
}

/**
 * O aviso embaixo do turno. Com "Repetir todo dia", fala da série inteira: até quando vai e em
 * quais dias o turno já está tomado. Sem repetir, avisa só se o lugar escolhido à mão está tomado.
 */
function avisoDoQuando(
  rascunho: RascunhoAtividade,
  lugar: LugarDaAtividade,
  plano: PlanoCarregado,
): { texto: string; temConflito: boolean } | null {
  if (lugar && pediuParaRepetir(rascunho)) {
    return avisoDaRepeticao(lugaresDaRepeticao(lugar, plano.viagem.data_fim), rascunho.duracao, plano);
  }
  if (rascunho.quando !== "escolho") return null;
  const texto = avisoDoLugar(lugar, rascunho.duracao, plano);
  return texto ? { texto, temConflito: true } : null;
}

/**
 * No "O Partiu encaixa", diz onde a regra achou lugar, antes de salvar. Sem turno livre, a
 * atividade vai para o Se der tempo, que não tem dia: o "Repetir todo dia" fica sem efeito.
 */
function ResultadoDoEncaixe({ lugar, repetirMarcado }: { lugar: LugarDaAtividade; repetirMarcado: boolean }) {
  const semTurno = repetirMarcado ? `${AVISO_SEM_TURNO} ${AVISO_SEM_REPETIR}` : AVISO_SEM_TURNO;
  return (
    <p
      role="status"
      className={`-mt-3 rounded-cartao px-4 py-3 font-semibold ${lugar ? "bg-mar-claro text-mar" : "bg-chip text-texto"}`}
    >
      {lugar ? `Vai entrar ${fraseDoLugar(lugar)}.` : semTurno}
    </p>
  );
}

/** No "Se der tempo", diz para onde a atividade vai e quando ela volta a aparecer. */
function ExplicacaoDoSeDerTempo() {
  return (
    <p role="status" className="-mt-3 rounded-cartao bg-chip px-4 py-3 font-semibold text-texto">
      Fica guardada sem dia. Quando sobrar um turno livre, ela aparece nas Sugestões para você, no Início.
    </p>
  );
}

/** "A manhã, a tarde e a noite de terça ficam reservadas.", como na prancha 08. */
function textoDoDiaTodo(lugar: LugarDaAtividade): string {
  const doDia = lugar ? `de ${nomeDoDia(lugar.data).replace("-feira", "")}` : "do dia em que ela entrar";
  return `A manhã, a tarde e a noite ${doDia} ficam reservadas. Não precisa escolher turno.`;
}

function CampoDia({ dias, valor, aoMudar }: { dias: string[]; valor: string; aoMudar: (data: string) => void }) {
  return (
    <CampoComIcone id="nova-atividade-dia" rotulo="Dia" icone="cal">
      <select
        id="nova-atividade-dia"
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        className={`${ESTILO_CAMPO} appearance-none pl-11 pr-10`}
      >
        {dias.map((dia) => (
          <option key={dia} value={dia}>
            {dataComDiaDaSemana(dia)}
          </option>
        ))}
      </select>
      <Icone
        nome="baixo"
        tamanho={18}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-texto-suave"
      />
    </CampoComIcone>
  );
}

/**
 * Os navegadores do Chromium (Chrome, Edge) desenham um relógio próprio à direita do campo de
 * horário, e a prancha 07 só tem o nosso, à esquerda. O deles fica invisível em cima do nosso, que
 * deixa o toque passar (pointer-events-none): um relógio só na tela, e tocar nele abre o seletor de
 * horário do navegador. Nos navegadores sem esse botão (hoje, Firefox e Safari), estas classes não
 * pegam em nada.
 */
const RELOGIO_DO_NAVEGADOR_SOBRE_O_NOSSO = [
  "relative",
  "[&::-webkit-calendar-picker-indicator]:absolute",
  "[&::-webkit-calendar-picker-indicator]:inset-y-0",
  "[&::-webkit-calendar-picker-indicator]:left-0",
  "[&::-webkit-calendar-picker-indicator]:h-auto",
  "[&::-webkit-calendar-picker-indicator]:w-11",
  "[&::-webkit-calendar-picker-indicator]:cursor-pointer",
  "[&::-webkit-calendar-picker-indicator]:opacity-0",
].join(" ");

function CampoHorario({ valor, aoMudar, erro }: { valor: string; aoMudar: (horario: string) => void; erro?: string }) {
  return (
    <div>
      <CampoComIcone id={ID_HORARIO} rotulo="Horário" opcional icone="relogio">
        <input
          id={ID_HORARIO}
          type="time"
          value={valor}
          onChange={(evento) => aoMudar(evento.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={erro ? "erro-horario" : undefined}
          className={`${ESTILO_CAMPO} pl-11 ${RELOGIO_DO_NAVEGADOR_SOBRE_O_NOSSO}`}
        />
      </CampoComIcone>
      <MensagemDeErro id="erro-horario" texto={erro} />
    </div>
  );
}

/** Rótulo em cima e um ícone dentro do campo, à esquerda (calendário, relógio, alfinete). */
function CampoComIcone({
  id,
  rotulo,
  opcional = false,
  icone,
  children,
}: {
  id: string;
  rotulo: string;
  opcional?: boolean;
  icone: NomeIcone;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={ESTILO_TITULO_PERGUNTA}>
        {rotulo} {opcional && <span className="font-normal text-texto-suave">(opcional)</span>}
      </label>
      <div className="relative">
        {/* z-10: o campo de horário é relative (RELOGIO_DO_NAVEGADOR_SOBRE_O_NOSSO) e cobriria o ícone. */}
        <Icone
          nome={icone}
          tamanho={18}
          className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-texto-suave"
        />
        {children}
      </div>
    </div>
  );
}

/**
 * "Mais opções": categoria, prioridade, repetir todo dia e ao ar livre. Fechado por padrão, como
 * no protótipo. Quem fica no Se der tempo não tem dia, então não tem como repetir todo dia.
 */
function MaisOpcoes({
  rascunho,
  mudar,
}: {
  rascunho: RascunhoAtividade;
  mudar: <Campo extends keyof RascunhoAtividade>(campo: Campo, valor: RascunhoAtividade[Campo]) => void;
}) {
  return (
    <details className="group border-y border-borda">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-semibold">Mais opções</span>
          <span className="text-menor text-texto-suave">Categoria, prioridade, repetir todo dia, ao ar livre</span>
        </span>
        <Icone nome="baixo" className="text-texto-suave transition group-open:rotate-180" />
      </summary>

      <div className="flex flex-col gap-5 pb-5">
        <fieldset>
          <legend className={ESTILO_TITULO_PERGUNTA}>Categoria</legend>
          <div className="flex flex-wrap gap-2">
            <OpcaoPilula
              tipo="radio"
              nome="categoria"
              marcada={rascunho.categoria === null}
              aoMudar={() => mudar("categoria", null)}
            >
              Sem categoria
            </OpcaoPilula>
            {CATEGORIAS.map((categoria) => (
              <OpcaoPilula
                key={categoria}
                tipo="radio"
                nome="categoria"
                marcada={rascunho.categoria === categoria}
                aoMudar={() => mudar("categoria", categoria)}
              >
                {/* A bolinha já diz o nome da categoria ao leitor de tela; aqui o texto ao lado basta. */}
                <span aria-hidden="true" className="inline-flex">
                  <BolinhaCategoria categoria={categoria} />
                </span>
                {ROTULO_CATEGORIA[categoria]}
              </OpcaoPilula>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={ESTILO_TITULO_PERGUNTA}>Detalhes</legend>
          <div className="flex flex-wrap gap-2">
            <OpcaoPilula
              tipo="checkbox"
              nome="prioridade"
              marcada={rascunho.prioridadeAlta}
              aoMudar={() => mudar("prioridadeAlta", !rascunho.prioridadeAlta)}
            >
              Prioridade alta
            </OpcaoPilula>
            {rascunho.quando !== "se_der_tempo" && (
              <OpcaoPilula
                tipo="checkbox"
                nome="repetir_todo_dia"
                marcada={rascunho.repetirTodoDia}
                aoMudar={() => mudar("repetirTodoDia", !rascunho.repetirTodoDia)}
              >
                Repetir todo dia
              </OpcaoPilula>
            )}
            <OpcaoPilula
              tipo="checkbox"
              nome="ao_ar_livre"
              marcada={rascunho.aoArLivre}
              aoMudar={() => mudar("aoArLivre", !rascunho.aoArLivre)}
            >
              Ao ar livre
            </OpcaoPilula>
          </div>
        </fieldset>
      </div>
    </details>
  );
}
