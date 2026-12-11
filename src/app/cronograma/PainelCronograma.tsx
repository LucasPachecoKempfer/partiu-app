"use client";

import { useCallback, useRef, useState } from "react";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { Botao } from "@/componentes/Botao";
import { ConfirmarApagar } from "@/componentes/ConfirmarApagar";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { GradeComLateral } from "@/componentes/GradeComLateral";
import { Icone } from "@/componentes/Icone";
import { SemFerias } from "@/componentes/SemFerias";
import { semanaEstaVazia, type Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso, intervaloDeDatas } from "@/dominio/datas";
import { diasQueAindaDaoParaMarcar, fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { mesQueMostraODia, primeiroDoMes } from "@/dominio/mes";
import { avisosDeTurnoLivre, chaveDaSugestao, semAsDispensadas } from "@/dominio/se-der-tempo";
import { diaInicial, diasDaSemana } from "@/dominio/semana";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import type { Previa } from "./CartaoAtividade";
import { ColunaLateral } from "./ColunaLateral";
import { montarAtividade, ondeVaiEntrar, rascunhoInicial, type RascunhoAtividade } from "./dados-atividade";
import { DiaEscolhido, type SugestoesDeTurnoLivre } from "./DiaEscolhido";
import { GavetaNovaAtividade } from "./GavetaNovaAtividade";
import { MesAberto } from "./MesAberto";
import { SemanaVazia } from "./SemanaVazia";
import { TiraDaSemana } from "./TiraDaSemana";

/** Abre o plano salvo e mostra o cronograma, ou o convite para planejar. */
export function PainelCronograma() {
  const agora = useAgora();
  const { estado, erroAoSalvar, marcarFeita, remarcar, adicionar, desfazerAdicionar, apagar, restaurar } =
    useCronograma(agora);

  if (estado.situacao === "carregando") return null;
  if (estado.situacao === "erro") return <ErroAoAbrirPlano />;
  if (estado.situacao === "sem_viagem") return <SemFerias />;
  return (
    <Cronograma
      plano={estado}
      agora={agora}
      erroAoSalvar={erroAoSalvar}
      aoMarcarFeita={marcarFeita}
      aoRemarcar={remarcar}
      aoAdicionar={adicionar}
      aoDesfazerAdicionar={desfazerAdicionar}
      aoApagar={apagar}
      aoRestaurar={restaurar}
    />
  );
}

/** Abaixo de 640 px (o `sm` do Tailwind) o mês aberto mostra um mês só, e não dois (MesAberto). */
function mesesDoCalendarioNaTela(): 1 | 2 {
  return window.matchMedia("(min-width: 640px)").matches ? 2 : 1;
}

/**
 * O aviso com Desfazer depois de mexer no plano. Desfazer uma atividade nova apaga; desfazer uma
 * sugestão aceita devolve o item ao Se der tempo; desfazer o apagar traz a atividade de volta.
 * Guarda a atividade inteira: depois de apagada, ela não está mais na lista do plano.
 */
type AvisoComDesfazer = {
  atividade: Atividade;
  mensagem: string;
  desfazer: "apagar" | "voltar_para_se_der_tempo" | "restaurar";
};

function Cronograma({
  plano,
  agora,
  erroAoSalvar,
  aoMarcarFeita,
  aoRemarcar,
  aoAdicionar,
  aoDesfazerAdicionar,
  aoApagar,
  aoRestaurar,
}: {
  plano: PlanoCarregado;
  agora: Date;
  erroAoSalvar: string | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => Promise<Atividade | null>;
  aoAdicionar: (nova: AtividadeEntrada) => Promise<Atividade>;
  aoDesfazerAdicionar: (id: string) => void;
  aoApagar: (atividade: Atividade) => Promise<boolean>;
  aoRestaurar: (atividade: Atividade) => void;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  const [diaEscolhido, setDiaEscolhido] = useState(() => diaInicial(viagem, hoje));
  // O mês aberto (prancha 06), guardado pelo primeiro mês mostrado; null com o mês fechado.
  const [mesAberto, setMesAberto] = useState<string | null>(null);
  // O rascunho da gaveta Nova atividade; null com a gaveta fechada.
  const [rascunho, setRascunho] = useState<RascunhoAtividade | null>(null);
  // Cada abertura monta a gaveta do zero, sem os erros da vez anterior.
  const [aberturasDaGaveta, setAberturasDaGaveta] = useState(0);
  // A mesma contagem, lida depois de gravar: se a gaveta foi reaberta no meio, não é a mesma.
  const aberturaAtual = useRef(0);
  const [aviso, setAviso] = useState<AvisoComDesfazer | null>(null);
  // A atividade da lixeira, esperando a confirmação; null com a pergunta fechada.
  const [paraApagar, setParaApagar] = useState<Atividade | null>(null);
  // As sugestões de turno livre dispensadas com "Agora não", até recarregar a página.
  const [dispensadas, setDispensadas] = useState<ReadonlySet<string>>(() => new Set());
  const esconderAviso = useCallback(() => setAviso(null), []);

  // Com a gaveta aberta, o cronograma vai para o dia onde a atividade vai entrar e mostra a prévia.
  const lugar = rascunho ? ondeVaiEntrar(rascunho, { viagem, atividades, bloqueados, agora }) : null;
  const previa: Previa | null =
    rascunho && lugar ? { titulo: rascunho.titulo, categoria: rascunho.categoria, turno: lugar.turno } : null;
  const diaMostrado = previa && lugar ? lugar.data : diaEscolhido;
  const avisosLivres = semAsDispensadas(avisosDeTurnoLivre({ viagem, atividades, bloqueados, agora }), dispensadas);
  const semana = diasDaSemana(diaMostrado);
  // Semana sem nada marcado, mas com uma sugestão de turno livre, mostra os dias para a sugestão aparecer.
  const vazia =
    !previa &&
    semanaEstaVazia(semana, atividades, bloqueados) &&
    !avisosLivres.some((avisoLivre) => semana.includes(avisoLivre.data));
  const diasParaEscolher = diasQueAindaDaoParaMarcar(viagem, agora);

  // Hoje e as setas da semana levam o calendário junto, se o dia sair dos meses mostrados.
  function escolherNaTira(dia: string) {
    setDiaEscolhido(dia);
    if (mesAberto) setMesAberto(mesQueMostraODia(mesAberto, dia, mesesDoCalendarioNaTela()));
  }

  // Escolher no calendário abre a semana do dia e fecha o mês: o dia aparece logo embaixo.
  function escolherNoMes(dia: string) {
    setDiaEscolhido(dia);
    setMesAberto(null);
  }

  function alternarMes() {
    setMesAberto(mesAberto ? null : primeiroDoMes(diaMostrado));
  }

  function abrirGaveta() {
    // O aviso da anterior ficaria atrás da gaveta, com o Desfazer fora de alcance.
    setAviso(null);
    setRascunho(rascunhoInicial(diaEscolhido, diasParaEscolher, hoje, agora, viagem.fuso));
    aberturaAtual.current += 1;
    setAberturasDaGaveta(aberturaAtual.current);
  }

  async function salvarNovaAtividade() {
    if (!rascunho) return;
    const abertura = aberturaAtual.current;
    const nova = montarAtividade(rascunho, lugar, {
      id: crypto.randomUUID(),
      viagemId: viagem.id,
      ordem: proximaOrdem(atividades, lugar),
    });
    const salva = await aoAdicionar(nova);
    // A gaveta trava enquanto grava, mas se mesmo assim fecharam e abriram outra,
    // a nova fica como está: fechar ou trocar o dia agora apagaria o que estão digitando.
    if (aberturaAtual.current !== abertura) return;
    setRascunho(null);
    if (lugar) setDiaEscolhido(lugar.data);
    setAviso({ atividade: salva, mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugar)}.`, desfazer: "apagar" });
  }

  const sugestoes: SugestoesDeTurnoLivre = {
    avisos: avisosLivres,
    async aoAdicionar(atividade, lugarLivre) {
      setAviso(null);
      const salva = await aoRemarcar(atividade, lugarLivre);
      if (!salva) return; // o erro já aparece no cronograma
      setAviso({
        atividade: salva,
        mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugarLivre)}.`,
        desfazer: "voltar_para_se_der_tempo",
      });
    },
    aoDispensar(atividade, lugarLivre) {
      setDispensadas((anteriores) => new Set(anteriores).add(chaveDaSugestao(atividade, lugarLivre)));
    },
  };

  // A lixeira só abre a pergunta; apaga quem confirma.
  async function apagarConfirmada() {
    if (!paraApagar) return;
    const atividade = paraApagar;
    setParaApagar(null);
    setAviso(null);
    const apagou = await aoApagar(atividade);
    if (apagou) setAviso({ atividade, mensagem: `${atividade.titulo} saiu do plano.`, desfazer: "restaurar" });
  }

  function desfazer({ atividade, desfazer: comoDesfazer }: AvisoComDesfazer) {
    setAviso(null);
    if (comoDesfazer === "apagar") {
      aoDesfazerAdicionar(atividade.id);
      return;
    }
    if (comoDesfazer === "restaurar") {
      aoRestaurar(atividade);
      return;
    }
    // A versão de agora, que pode ter mudado depois do aviso (marcada como feita, por exemplo).
    const atual = atividades.find((cada) => cada.id === atividade.id);
    if (atual) aoRemarcar(atual, null);
  }

  return (
    <GradeComLateral colunas="cronograma">
      <div>
        {/* Como na prancha 05, o botão fica alinhado embaixo, com a linha do destino. */}
        <header className="mb-[26px] flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div>
            <h1 className="text-titulo-pagina">Cronograma</h1>
            <p className="mt-1 text-corpo text-texto-suave">
              {viagem.nome_destino}, de {intervaloDeDatas(viagem.data_inicio, viagem.data_fim)}
            </p>
          </div>
          <Botao onClick={abrirGaveta}>
            <Icone nome="mais" tamanho={18} />
            Nova atividade
          </Botao>
        </header>

        <TiraDaSemana
          viagem={viagem}
          hoje={hoje}
          diaEscolhido={diaMostrado}
          aoEscolher={escolherNaTira}
          mesAberto={mesAberto !== null}
          aoAlternarMes={alternarMes}
        />

        {mesAberto && (
          <MesAberto
            mes={mesAberto}
            aoMudarMes={setMesAberto}
            viagem={viagem}
            hoje={hoje}
            diaAberto={diaMostrado}
            aoEscolher={escolherNoMes}
          />
        )}

        {erroAoSalvar && (
          <p role="alert" className="mt-6 rounded-cartao bg-coral-claro px-4 py-3 font-semibold text-coral-texto">
            {erroAoSalvar}
          </p>
        )}

        {vazia ? (
          <SemanaVazia aoAdicionar={abrirGaveta} />
        ) : (
          <DiaEscolhido
            data={diaMostrado}
            hoje={hoje}
            agora={agora}
            viagem={viagem}
            atividades={atividades}
            bloqueados={bloqueados}
            previa={previa}
            sugestoes={sugestoes}
            aoMarcarFeita={aoMarcarFeita}
            aoApagar={setParaApagar}
          />
        )}
      </div>

      <ColunaLateral plano={plano} hoje={hoje} agora={agora} aoRemarcar={aoRemarcar} aoApagar={setParaApagar} />

      <ConfirmarApagar
        titulo={paraApagar?.titulo ?? null}
        aoConfirmar={apagarConfirmada}
        aoCancelar={() => setParaApagar(null)}
      />

      <GavetaNovaAtividade
        key={aberturasDaGaveta}
        rascunho={rascunho}
        lugar={lugar}
        plano={plano}
        diasParaEscolher={diasParaEscolher}
        aoMudar={setRascunho}
        aoFechar={() => setRascunho(null)}
        aoSalvar={salvarNovaAtividade}
      />

      {aviso && (
        <AvisoDesfazer
          // Um aviso novo recomeça a contagem, mesmo sendo da mesma atividade (apagar e adicionar).
          key={`${aviso.desfazer} ${aviso.atividade.id}`}
          mensagem={aviso.mensagem}
          aoDesfazer={() => desfazer(aviso)}
          aoSumir={esconderAviso}
        />
      )}
    </GradeComLateral>
  );
}
