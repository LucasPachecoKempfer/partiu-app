import type { ReactNode } from "react";
import { BotaoIcone } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import { dataPorExtenso, mesPorExtenso, nomeDoDia, nomeDoMes, numeroDoDia } from "@/dominio/datas";
import {
  limitarMes,
  semanasDoMes,
  somarMeses,
  temMesAntes,
  temMesDepois,
  type DiaNoMes,
} from "@/dominio/mes";

type DatasDaViagem = { data_inicio: string; data_fim: string };

export const ID_MES_ABERTO = "mes-aberto";

const NOMES_DA_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/**
 * O mês aberto (prancha 06): dois meses lado a lado (um só no celular), com as férias numa
 * faixa e a semana da tira contornada. Escolher um dia das férias abre a semana dele.
 */
export function MesAberto({
  mes,
  aoMudarMes,
  viagem,
  hoje,
  diaAberto,
  aoEscolher,
}: {
  /** O primeiro mês mostrado, pelo primeiro dia ("2026-12-01"). */
  mes: string;
  aoMudarMes: (mes: string) => void;
  viagem: DatasDaViagem;
  hoje: string;
  diaAberto: string;
  aoEscolher: (dia: string) => void;
}) {
  const marcas = { viagem, hoje, diaAberto };
  const proximoMes = somarMeses(mes, 1);

  return (
    <section
      id={ID_MES_ABERTO}
      aria-label="Mês aberto"
      className="mt-3 grid gap-3 rounded-[24px] border border-borda bg-cartao px-4 pb-[18px] pt-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-center gap-2">
          <BotaoIcone
            icone="voltar"
            rotulo="Mês anterior"
            onClick={() => aoMudarMes(somarMeses(mes, -1))}
            disabled={!temMesAntes(mes, viagem)}
          />
          <BotaoIcone
            icone="avancar"
            rotulo="Próximo mês"
            onClick={() => aoMudarMes(somarMeses(mes, 1))}
            disabled={!temMesDepois(mes, viagem)}
          />
          {/* No celular os seletores não cabem ao lado das setas; o título do mês já diz qual é. */}
          <div className="hidden items-center gap-2 sm:flex">
            <SeletorDoMes mes={mes} viagem={viagem} aoMudarMes={aoMudarMes} />
            <SeletorDoAno mes={mes} viagem={viagem} aoMudarMes={aoMudarMes} />
          </div>
        </div>
        <Legenda />
      </div>

      <div className="grid gap-10 sm:grid-cols-2">
        <CalendarioDoMes mes={mes} semanas={semanasDoMes(mes, marcas)} aoEscolher={aoEscolher} />
        {/* No celular cabe um mês só; as setas andam de um em um. */}
        <div className="hidden sm:block">
          <CalendarioDoMes mes={proximoMes} semanas={semanasDoMes(proximoMes, marcas)} aoEscolher={aoEscolher} />
        </div>
      </div>
    </section>
  );
}

const ESTILO_SELETOR =
  "h-11 cursor-pointer appearance-none rounded-[12px] border-[1.5px] border-borda bg-cartao pl-4 pr-10 font-semibold hover:border-mar";

/** "dezembro", com os meses sem férias desligados. */
function SeletorDoMes({
  mes,
  viagem,
  aoMudarMes,
}: {
  mes: string;
  viagem: DatasDaViagem;
  aoMudarMes: (mes: string) => void;
}) {
  const ano = mes.slice(0, 4);
  const meses = Array.from({ length: 12 }, (_vazio, posicao) => `${ano}-${String(posicao + 1).padStart(2, "0")}-01`);
  return (
    <ComSetinha>
      <select
        aria-label="Mês"
        value={mes}
        onChange={(evento) => aoMudarMes(evento.target.value)}
        className={ESTILO_SELETOR}
      >
        {meses.map((opcao) => (
          <option key={opcao} value={opcao} disabled={limitarMes(opcao, viagem) !== opcao}>
            {nomeDoMes(opcao)}
          </option>
        ))}
      </select>
    </ComSetinha>
  );
}

/** "2026": os anos das férias. Trocar o ano mantém o mês, se ele tiver férias. */
function SeletorDoAno({
  mes,
  viagem,
  aoMudarMes,
}: {
  mes: string;
  viagem: DatasDaViagem;
  aoMudarMes: (mes: string) => void;
}) {
  const primeiroAno = Number(viagem.data_inicio.slice(0, 4));
  const ultimoAno = Number(viagem.data_fim.slice(0, 4));
  const anos = Array.from({ length: ultimoAno - primeiroAno + 1 }, (_vazio, posicao) => String(primeiroAno + posicao));
  return (
    <ComSetinha>
      <select
        aria-label="Ano"
        value={mes.slice(0, 4)}
        onChange={(evento) => aoMudarMes(limitarMes(`${evento.target.value}${mes.slice(4)}`, viagem))}
        className={ESTILO_SELETOR}
      >
        {anos.map((ano) => (
          <option key={ano} value={ano}>
            {ano}
          </option>
        ))}
      </select>
    </ComSetinha>
  );
}

/** A setinha para baixo dentro do seletor, como nos botões do protótipo. */
function ComSetinha({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <Icone nome="baixo" tamanho={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
    </div>
  );
}

/** Só para quem vê: o leitor de tela ouve o rótulo de cada dia. */
function Legenda() {
  const itens = [
    { texto: "Férias", amostra: "rounded-[6px] bg-mar-claro" },
    { texto: "Já passou", amostra: "rounded-[6px] bg-passou" },
    { texto: "Hoje", amostra: "rounded-full bg-mar" },
    { texto: "Semana aberta", amostra: "rounded-[6px] shadow-[inset_0_0_0_2px_var(--cor-texto)]" },
  ];
  return (
    <ul aria-hidden="true" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-menor">
      {itens.map((item) => (
        <li key={item.texto} className="flex items-center gap-2 whitespace-nowrap">
          <span className={`size-[18px] shrink-0 ${item.amostra}`} />
          {item.texto}
        </li>
      ))}
    </ul>
  );
}

function CalendarioDoMes({
  mes,
  semanas,
  aoEscolher,
}: {
  mes: string;
  semanas: DiaNoMes[][];
  aoEscolher: (dia: string) => void;
}) {
  return (
    <section aria-label={mesPorExtenso(mes)}>
      <h3 className="mb-1.5 text-titulo-cartao">{mesPorExtenso(mes)}</h3>
      <div aria-hidden="true" className="grid grid-cols-7 pb-1 text-center text-menor font-semibold text-texto-suave">
        {NOMES_DA_SEMANA.map((nome) => (
          <span key={nome}>{nome}</span>
        ))}
      </div>
      <div className="grid gap-y-1">
        {semanas.map((semana) => (
          <div key={semana[0].data} className="grid grid-cols-7">
            {semana.map((dia) => (
              <DiaDoCalendario key={dia.data} dia={dia} aoEscolher={() => aoEscolher(dia.data)} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function DiaDoCalendario({ dia, aoEscolher }: { dia: DiaNoMes; aoEscolher: () => void }) {
  // Os dias dos meses vizinhos só completam a semana: aparecem no mês deles.
  if (!dia.doMes) {
    return (
      <span aria-hidden="true" className="grid h-11 place-items-center font-semibold text-fora-do-mes">
        {numeroDoDia(dia.data)}
      </span>
    );
  }

  const numero = <span className={classesDoNumero(dia)}>{numeroDoDia(dia.data)}</span>;
  if (dia.situacao === "fora_das_ferias") {
    return <span className={classesDaCelula(dia)}>{numero}</span>;
  }
  return (
    <button
      type="button"
      onClick={aoEscolher}
      aria-label={rotuloDoDia(dia)}
      aria-current={dia.situacao === "hoje" ? "date" : undefined}
      className={`group cursor-pointer ${classesDaCelula(dia)}`}
    >
      {numero}
    </button>
  );
}

/** A célula inteira: a faixa das férias e o contorno da semana aberta. */
function classesDaCelula(dia: DiaNoMes): string {
  const classes = ["relative grid h-11 w-full place-items-center font-semibold"];
  if (dia.situacao === "passou") classes.push("bg-passou text-passou-texto");
  else if (dia.situacao !== "fora_das_ferias") classes.push("bg-mar-claro");
  classes.push(arredondamento(dia), contornoDaSemana(dia));
  return classes.join(" ");
}

// Cada lado recebe um arredondamento só: duas classes de raio no mesmo lado empatam.
// Na ponta da semana aberta, o contorno (14 px) vale mais que a ponta da faixa (22 px), como no
// protótipo. No meio da semana, a faixa pode começar ou acabar arredondada: o contorno fica numa
// camada à parte (before), que não segue esse arredondamento, e a linha não se quebra.
function arredondamento(dia: DiaNoMes): string {
  const esquerda = dia.comecoDaSemanaAberta ? "rounded-l-[14px]" : dia.comecoDaFaixa ? "rounded-l-[22px]" : "";
  const direita = dia.fimDaSemanaAberta ? "rounded-r-[14px]" : dia.fimDaFaixa ? "rounded-r-[22px]" : "";
  return `${esquerda} ${direita}`;
}

// O contorno é uma sombra por dentro (2,5 px) numa camada por cima da célula: em cima e embaixo,
// e nas pontas da semana, com o canto de 14 px.
const CAMADA_DO_CONTORNO = "before:pointer-events-none before:absolute before:inset-0 before:content-['']";
const CONTORNO_DA_SEMANA = {
  meio: "before:shadow-[inset_0_2.5px_0_var(--cor-texto),inset_0_-2.5px_0_var(--cor-texto)]",
  comeco:
    "before:rounded-l-[14px] before:shadow-[inset_0_2.5px_0_var(--cor-texto),inset_0_-2.5px_0_var(--cor-texto),inset_2.5px_0_0_var(--cor-texto)]",
  fim: "before:rounded-r-[14px] before:shadow-[inset_0_2.5px_0_var(--cor-texto),inset_0_-2.5px_0_var(--cor-texto),inset_-2.5px_0_0_var(--cor-texto)]",
  // Mês que começa num domingo: a primeira semana tem um dia só.
  sozinho: "before:rounded-[14px] before:shadow-[inset_0_0_0_2.5px_var(--cor-texto)]",
};

function contornoDaSemana(dia: DiaNoMes): string {
  if (!dia.naSemanaAberta) return "";
  return `${CAMADA_DO_CONTORNO} ${ladosDoContorno(dia)}`;
}

function ladosDoContorno(dia: DiaNoMes): string {
  if (dia.comecoDaSemanaAberta && dia.fimDaSemanaAberta) return CONTORNO_DA_SEMANA.sozinho;
  if (dia.comecoDaSemanaAberta) return CONTORNO_DA_SEMANA.comeco;
  if (dia.fimDaSemanaAberta) return CONTORNO_DA_SEMANA.fim;
  return CONTORNO_DA_SEMANA.meio;
}

/** O número no círculo de 38 px: cheio em hoje, contornado na ida e na volta. */
function classesDoNumero(dia: DiaNoMes): string {
  const base = "grid size-[38px] place-items-center rounded-full transition";
  if (dia.situacao === "hoje") return `${base} bg-mar text-branco group-hover:brightness-110`;
  const passa = dia.situacao === "fora_das_ferias" ? "" : "group-hover:bg-cartao";
  if (!dia.idaOuVolta) return `${base} ${passa}`;
  const cor =
    dia.situacao === "passou"
      ? "text-passou-texto shadow-[inset_0_0_0_2px_var(--cor-passou-texto)]"
      : "text-mar shadow-[inset_0_0_0_2px_var(--cor-mar)]";
  return `${base} font-extrabold ${cor} ${passa}`;
}

/** "quarta-feira, 23 de dezembro, hoje", como na tira da semana. */
function rotuloDoDia(dia: DiaNoMes): string {
  const complemento = { hoje: ", hoje", passou: ", já passou", fora_das_ferias: "", por_vir: "" };
  return `${nomeDoDia(dia.data)}, ${dataPorExtenso(dia.data)}${complemento[dia.situacao]}`;
}
