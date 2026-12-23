"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ResumoDoDestino } from "@/catalogo";
import type { ProgramaOuIdeia } from "@/catalogo/esquema";
import { ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { Icone } from "@/componentes/Icone";
import { OpcaoCartao, OpcaoPilula } from "@/componentes/Opcao";
import { dentroDasDatas } from "@/dominio/periodo";
import { GOSTOS, QUEM_VAI, RITMOS, ROTULO_GOSTO, ROTULO_QUEM_VAI, ROTULO_RITMO, type Gosto } from "@/dominio/tipos";
import type { TurnoBloqueadoEntrada } from "@/esquemas/turno-bloqueado";
import type { ViagemCarregada } from "@/ganchos/useViagemAtiva";
import { useRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import { irParaEntrar } from "@/repositorio/remoto/repositorio-remoto";
import { CampoDatas, ID_CAMPO_IDA } from "./CampoDatas";
import {
  gravarFerias,
  rascunhoInicial,
  temErros,
  validarFerias,
  type ErrosFerias,
  type FalhaAoSalvar,
  type RascunhoDasFerias,
} from "./dados-ferias";
import type { DestinoEscolhido } from "./destino-escolhido";
import { FotoDoDestino } from "./FotoDoDestino";
import { PainelDoRascunho } from "./PainelDoRascunho";
import { ResumoFerias } from "./ResumoFerias";
import { TurnosOcupados } from "./TurnosOcupados";
import { useRascunhoDoAssistente } from "./useRascunhoDoAssistente";

const ID_CAMPO_DESTINO = "destino";

/** Qual erro some quando a pessoa mexe em cada campo. */
const ERRO_DO_CAMPO: Partial<Record<keyof RascunhoDasFerias, keyof ErrosFerias>> = {
  nome_destino: "destino",
  data_inicio: "datas",
  data_fim: "datas",
};

/**
 * Formulário de criar ou editar as férias. Nada é gravado antes de salvar.
 *
 * Férias novas têm, à direita, o rascunho do assistente (prancha 10), montado com os `programas`
 * do destino escolhido e as `ideias` genéricas. Férias que já existem têm o resumo e "Salvar
 * férias": o cronograma delas já começou, e as sugestões chegam pelo Início.
 * `destinos` são os resumos do catálogo, para mostrar a foto do destino escolhido.
 */
export function FormularioFerias({
  viagem,
  bloqueados,
  escolhido,
  destinos,
  programas,
  ideias,
}: ViagemCarregada & {
  escolhido: DestinoEscolhido | null;
  destinos: ResumoDoDestino[];
  programas: ProgramaOuIdeia[];
  ideias: ProgramaOuIdeia[];
}) {
  const router = useRouter();
  const repositorioAtual = useRepositorio();
  const [rascunho, setRascunho] = useState(() => rascunhoInicial(viagem, escolhido));
  const [bloqueios, setBloqueios] = useState<TurnoBloqueadoEntrada[]>(bloqueados);
  const [erros, setErros] = useState<ErrosFerias>({});
  const [salvando, setSalvando] = useState(false);
  const [falhaAoSalvar, setFalhaAoSalvar] = useState<FalhaAoSalvar | null>(null);
  // Liga na primeira falha só do rascunho e não desliga mais: as férias já estão gravadas, e o
  // formulário e o rascunho ficam travados até salvar dar certo (PainelDoRascunho).
  const [feriasJaSalvas, setFeriasJaSalvas] = useState(false);

  function mudar<Campo extends keyof RascunhoDasFerias>(
    campo: Campo,
    valor: RascunhoDasFerias[Campo],
  ) {
    setRascunho((atual) => ({ ...atual, [campo]: valor }));
    // A mensagem de erro some assim que a pessoa mexe no campo; volta a conferir no Salvar.
    const erroDoCampo = ERRO_DO_CAMPO[campo];
    if (erroDoCampo) setErros((atuais) => ({ ...atuais, [erroDoCampo]: undefined }));
  }

  // Digitado, o destino é livre: a viagem deixa de apontar para um destino que saiu do catálogo.
  function digitarDestino(nome: string) {
    mudar("destino_id", null);
    mudar("nome_destino", nome);
  }

  function alternarGosto(gosto: Gosto) {
    const jaMarcado = rascunho.gostos.includes(gosto);
    const gostos = jaMarcado
      ? rascunho.gostos.filter((marcado) => marcado !== gosto)
      : [...rascunho.gostos, gosto];
    mudar("gostos", gostos);
  }

  function marcarTurno(bloqueio: TurnoBloqueadoEntrada) {
    setBloqueios((atuais) => [...atuais, bloqueio]);
  }

  function liberarTurno(id: string) {
    setBloqueios((atuais) => atuais.filter((bloqueio) => bloqueio.id !== id));
  }

  // Um id que não está mais no catálogo não acha nada, e o destino aparece como livre.
  const destinoDoCatalogo = destinos.find((destino) => destino.id === rascunho.destino_id);
  // Quem veio escolhendo na tela Destinos volta para ela; quem veio do Início, para o Início.
  const voltarPara = escolhido ? { href: "/destinos", rotulo: "Destinos" } : { href: "/", rotulo: "Início" };

  // A lista guarda todos os turnos marcados nesta tela. Os que ficam fora das datas somem da
  // tela e, ao salvar, saem do plano; até lá, voltar as datas traz eles de volta.
  const bloqueiosNasDatas = dentroDasDatas(bloqueios, rascunho.data_inicio, rascunho.data_fim);

  const feriasNovas = viagem === null;
  const rascunhoDoAssistente = useRascunhoDoAssistente({
    ligado: feriasNovas,
    ferias: rascunho,
    bloqueios: bloqueiosNasDatas,
    programas,
    ideias,
  });

  /** Com o rascunho: "Salvar no cronograma". Sem: "Prefiro montar do zero" e "Salvar férias". */
  async function salvar(comRascunho: boolean) {
    const encontrados = validarFerias(rascunho);
    setErros(encontrados);
    if (temErros(encontrados)) {
      // Leva quem usa teclado ou leitor de tela até o primeiro campo com problema.
      const primeiroComErro = encontrados.destino ? ID_CAMPO_DESTINO : ID_CAMPO_IDA;
      document.getElementById(primeiroComErro)?.focus();
      return;
    }

    setSalvando(true);
    setFalhaAoSalvar(null);
    const atividades = comRascunho ? rascunhoDoAssistente.atividadesParaSalvar() : [];
    const falha = await gravarFerias(repositorioAtual, rascunho, bloqueiosNasDatas, atividades, {
      feriasJaSalvas,
      // Só acontece com conta: o repositório remoto já chamou irParaEntrar com o aviso de sempre.
      // Esta chamada vem no mesmo instante, antes de a página trocar, e o navegador troca o destino
      // pelo dela, com o aviso que diz o que não entrou.
      aoPerderASessao: irParaEntrar,
    });
    if (falha) {
      if (falha === "rascunho") setFeriasJaSalvas(true);
      setFalhaAoSalvar(falha);
      setSalvando(false);
      return;
    }
    // Férias novas vão para o cronograma, com o rascunho ou vazio; editar volta para o Início.
    router.push(feriasNovas ? "/cronograma" : "/");
  }

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault();
    void salvar(feriasNovas);
  }

  return (
    <form
      onSubmit={aoEnviar}
      noValidate
      className="grid items-start gap-8 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-9"
    >
      {/* Depois de uma falha só no rascunho, o formulário trava com ele (PainelDoRascunho): mudar as
          datas ou o ritmo trocaria os itens que tentar de novo vai gravar. Enquanto salva também. */}
      <fieldset disabled={feriasJaSalvas || salvando} className="flex min-w-0 flex-col gap-6">
        <Link href={voltarPara.href} className="inline-flex items-center gap-1 self-start font-bold text-mar">
          <Icone nome="voltar" tamanho={18} />
          {voltarPara.rotulo}
        </Link>

        {destinoDoCatalogo ? (
          <FotoDoDestino destino={destinoDoCatalogo} />
        ) : (
          <>
            <h1 className="text-titulo-pagina">{viagem ? "Suas férias" : "Planejar as férias"}</h1>
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label htmlFor={ID_CAMPO_DESTINO} className={ESTILO_TITULO_PERGUNTA}>
                  Para onde?
                </label>
                <Link href="/destinos" className="text-menor font-semibold text-mar">
                  Ver os destinos
                </Link>
              </div>
              <input
                id={ID_CAMPO_DESTINO}
                value={rascunho.nome_destino}
                onChange={(evento) => digitarDestino(evento.target.value)}
                maxLength={120}
                placeholder="Rio de Janeiro"
                aria-invalid={Boolean(erros.destino)}
                aria-describedby={erros.destino ? "erro-destino" : undefined}
                className="h-[52px] w-full rounded-botao border-[1.5px] border-borda bg-cartao px-4 placeholder:text-texto-suave/60"
              />
              <MensagemDeErro id="erro-destino" texto={erros.destino} />
            </div>
          </>
        )}

        <CampoDatas
          inicio={rascunho.data_inicio}
          fim={rascunho.data_fim}
          aoMudarInicio={(data) => mudar("data_inicio", data)}
          aoMudarFim={(data) => mudar("data_fim", data)}
          erro={erros.datas}
        />

        <fieldset>
          <legend className={ESTILO_TITULO_PERGUNTA}>Quem vai?</legend>
          <div className="flex flex-wrap gap-2">
            {QUEM_VAI.map((quem) => (
              <OpcaoPilula
                key={quem}
                tipo="radio"
                nome="quem_vai"
                marcada={rascunho.quem_vai === quem}
                aoMudar={() => mudar("quem_vai", quem)}
              >
                {ROTULO_QUEM_VAI[quem]}
              </OpcaoPilula>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={ESTILO_TITULO_PERGUNTA}>Qual o ritmo?</legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {RITMOS.map((ritmo) => (
              <OpcaoCartao
                key={ritmo}
                nome="ritmo"
                marcada={rascunho.ritmo === ritmo}
                aoMudar={() => mudar("ritmo", ritmo)}
                titulo={ROTULO_RITMO[ritmo].nome}
                descricao={ROTULO_RITMO[ritmo].descricao}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={ESTILO_TITULO_PERGUNTA}>Do que vocês gostam?</legend>
          <div className="flex flex-wrap gap-2">
            {GOSTOS.map((gosto) => (
              <OpcaoPilula
                key={gosto}
                tipo="checkbox"
                nome="gostos"
                marcada={rascunho.gostos.includes(gosto)}
                aoMudar={() => alternarGosto(gosto)}
              >
                {ROTULO_GOSTO[gosto]}
              </OpcaoPilula>
            ))}
          </div>
        </fieldset>

        <TurnosOcupados
          viagemId={rascunho.id}
          inicio={rascunho.data_inicio}
          fim={rascunho.data_fim}
          bloqueios={bloqueiosNasDatas}
          aoMarcar={marcarTurno}
          aoLiberar={liberarTurno}
        />
      </fieldset>

      {feriasNovas ? (
        <PainelDoRascunho
          rascunho={rascunhoDoAssistente}
          destinoLivre={!destinoDoCatalogo && rascunho.nome_destino.trim() !== ""}
          salvando={salvando}
          falhaAoSalvar={falhaAoSalvar}
          feriasJaSalvas={feriasJaSalvas}
          aoMontarDoZero={() => void salvar(false)}
        />
      ) : (
        <ResumoFerias
          rascunho={rascunho}
          turnosOcupados={bloqueiosNasDatas.length}
          salvando={salvando}
          falhouAoSalvar={falhaAoSalvar !== null}
        />
      )}
    </form>
  );
}
