"use client";

import { useCallback, useState } from "react";
import { AvisoDesfazer } from "@/componentes/AvisoDesfazer";
import { Botao } from "@/componentes/Botao";
import { ErroAoAbrirPlano } from "@/componentes/ErroAoAbrirPlano";
import { Icone } from "@/componentes/Icone";
import { SemFerias } from "@/componentes/SemFerias";
import { semanaEstaVazia, type Remarcacao } from "@/dominio/cronograma";
import { dataNoFuso, intervaloDeDatas } from "@/dominio/datas";
import { fraseDoLugar, proximaOrdem } from "@/dominio/lugar-da-atividade";
import { diaInicial, diasDaSemana } from "@/dominio/semana";
import type { AtividadeEntrada } from "@/esquemas/atividade";
import { useAgora } from "@/ganchos/useAgora";
import { useCronograma, type PlanoCarregado } from "@/ganchos/useCronograma";
import type { Atividade } from "@/repositorio/tipos";
import type { Previa } from "./CartaoAtividade";
import { ColunaLateral } from "./ColunaLateral";
import { montarAtividade, ondeVaiEntrar, rascunhoInicial, type RascunhoAtividade } from "./dados-atividade";
import { DiaEscolhido } from "./DiaEscolhido";
import { GavetaNovaAtividade } from "./GavetaNovaAtividade";
import { SemanaVazia } from "./SemanaVazia";
import { TiraDaSemana } from "./TiraDaSemana";

/** Abre o plano salvo e mostra o cronograma, ou o convite para planejar. */
export function PainelCronograma() {
  const agora = useAgora();
  const { estado, erroAoSalvar, marcarFeita, remarcar, adicionar, desfazerAdicionar } = useCronograma(agora);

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
    />
  );
}

type AvisoDeAdicionada = { id: string; mensagem: string };

function Cronograma({
  plano,
  agora,
  erroAoSalvar,
  aoMarcarFeita,
  aoRemarcar,
  aoAdicionar,
  aoDesfazerAdicionar,
}: {
  plano: PlanoCarregado;
  agora: Date;
  erroAoSalvar: string | null;
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRemarcar: (atividade: Atividade, destino: Remarcacao | null) => void;
  aoAdicionar: (nova: AtividadeEntrada) => Promise<Atividade>;
  aoDesfazerAdicionar: (id: string) => void;
}) {
  const { viagem, atividades, bloqueados } = plano;
  const hoje = dataNoFuso(agora, viagem.fuso);
  const [diaEscolhido, setDiaEscolhido] = useState(() => diaInicial(viagem, hoje));
  // O rascunho da gaveta Nova atividade; null com a gaveta fechada.
  const [rascunho, setRascunho] = useState<RascunhoAtividade | null>(null);
  // Cada abertura monta a gaveta do zero, sem os erros da vez anterior.
  const [aberturasDaGaveta, setAberturasDaGaveta] = useState(0);
  const [aviso, setAviso] = useState<AvisoDeAdicionada | null>(null);
  const esconderAviso = useCallback(() => setAviso(null), []);

  // Com a gaveta aberta, o cronograma vai para o dia onde a atividade vai entrar e mostra a prévia.
  const lugar = rascunho ? ondeVaiEntrar(rascunho, { viagem, atividades, bloqueados, agora }) : null;
  const previa: Previa | null =
    rascunho && lugar ? { titulo: rascunho.titulo, categoria: rascunho.categoria, turno: lugar.turno } : null;
  const diaMostrado = previa && lugar ? lugar.data : diaEscolhido;
  const vazia = !previa && semanaEstaVazia(diasDaSemana(diaMostrado), atividades, bloqueados);

  function abrirGaveta() {
    // O aviso da anterior ficaria atrás da gaveta, com o Desfazer fora de alcance.
    setAviso(null);
    setRascunho(rascunhoInicial(diaEscolhido, hoje, agora, viagem.fuso));
    setAberturasDaGaveta((aberturas) => aberturas + 1);
  }

  async function salvarNovaAtividade() {
    if (!rascunho) return;
    const nova = montarAtividade(rascunho, lugar, {
      id: crypto.randomUUID(),
      viagemId: viagem.id,
      ordem: proximaOrdem(atividades, lugar),
    });
    const salva = await aoAdicionar(nova);
    setRascunho(null);
    if (lugar) setDiaEscolhido(lugar.data);
    setAviso({ id: salva.id, mensagem: `${salva.titulo} entrou ${fraseDoLugar(lugar)}.` });
  }

  function desfazer(id: string) {
    setAviso(null);
    aoDesfazerAdicionar(id);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-11">
      <div>
        <header className="mb-[26px] flex items-start justify-between gap-6">
          <div>
            <h1 className="text-titulo-pagina">Cronograma</h1>
            <p className="mt-1 text-corpo text-texto-suave">
              {viagem.nome_destino}, de {intervaloDeDatas(viagem.data_inicio, viagem.data_fim)}
            </p>
          </div>
          <Botao onClick={abrirGaveta} className="mt-1">
            <Icone nome="mais" tamanho={18} />
            Nova atividade
          </Botao>
        </header>

        <TiraDaSemana viagem={viagem} hoje={hoje} diaEscolhido={diaMostrado} aoEscolher={setDiaEscolhido} />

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
            aoMarcarFeita={aoMarcarFeita}
          />
        )}
      </div>

      <ColunaLateral plano={plano} hoje={hoje} agora={agora} aoRemarcar={aoRemarcar} />

      <GavetaNovaAtividade
        key={aberturasDaGaveta}
        rascunho={rascunho}
        lugar={lugar}
        plano={plano}
        aoMudar={setRascunho}
        aoFechar={() => setRascunho(null)}
        aoSalvar={salvarNovaAtividade}
      />

      {aviso && (
        <AvisoDesfazer
          key={aviso.id}
          mensagem={aviso.mensagem}
          aoDesfazer={() => desfazer(aviso.id)}
          aoSumir={esconderAviso}
        />
      )}
    </div>
  );
}
