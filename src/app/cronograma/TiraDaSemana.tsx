import { Botao, BotaoIcone } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import { dataPorExtenso, intervaloDeDatas, nomeCurtoDoDia, nomeDoDia, numeroDoDia } from "@/dominio/datas";
import {
  diaInicial,
  diasDaSemana,
  outraSemana,
  situacaoDoDia,
  temSemanaAntes,
  temSemanaDepois,
  type SituacaoDoDia,
} from "@/dominio/semana";
import { ID_MES_ABERTO } from "./MesAberto";

type DatasDaViagem = { data_inicio: string; data_fim: string };

/** "21 a 27 de dezembro", os botões Hoje e Ver mês e a tira de segunda a domingo com as setas. */
export function TiraDaSemana({
  viagem,
  hoje,
  diaEscolhido,
  aoEscolher,
  mesAberto,
  aoAlternarMes,
}: {
  viagem: DatasDaViagem;
  hoje: string;
  diaEscolhido: string;
  aoEscolher: (dia: string) => void;
  mesAberto: boolean;
  aoAlternarMes: () => void;
}) {
  const dias = diasDaSemana(diaEscolhido);
  const hojeNasFerias = situacaoDoDia(hoje, hoje, viagem) === "hoje";

  const semanaAnterior = (
    <BotaoIcone
      icone="voltar"
      rotulo="Semana anterior"
      onClick={() => aoEscolher(outraSemana(diaEscolhido, -1, viagem))}
      disabled={!temSemanaAntes(diaEscolhido, viagem)}
    />
  );
  const proximaSemana = (
    <BotaoIcone
      icone="avancar"
      rotulo="Próxima semana"
      onClick={() => aoEscolher(outraSemana(diaEscolhido, 1, viagem))}
      disabled={!temSemanaDepois(diaEscolhido, viagem)}
    />
  );

  // No celular, as setas sobem para perto do Hoje e os 7 dias ganham a largura toda;
  // a partir de 640 px, elas ficam dos lados da tira, como no protótipo.
  // Cada seta aparece em um lugar só por vez: a escondida (display none) não recebe foco.
  return (
    <section aria-label="Semana">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-titulo-cartao">{intervaloDeDatas(dias[0], dias[6])}</h2>
        <div className="flex items-center gap-2">
          <span className="contents sm:hidden">{semanaAnterior}</span>
          <Botao
            variante="secundario"
            compacto
            onClick={() => aoEscolher(diaInicial(viagem, hoje))}
            disabled={!hojeNasFerias}
          >
            Hoje
          </Botao>
          <span className="contents sm:hidden">{proximaSemana}</span>
          <Botao
            variante={mesAberto ? "selecionado" : "secundario"}
            compacto
            onClick={aoAlternarMes}
            aria-expanded={mesAberto}
            aria-controls={ID_MES_ABERTO}
          >
            {mesAberto ? "Fechar mês" : "Ver mês"}
            <Icone nome={mesAberto ? "cima" : "baixo"} tamanho={18} />
          </Botao>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="hidden sm:contents">{semanaAnterior}</span>
        <ul className="grid flex-1 grid-cols-7 gap-1 sm:gap-2">
          {dias.map((dia) => (
            <li key={dia}>
              <BotaoDoDia
                dia={dia}
                situacao={situacaoDoDia(dia, hoje, viagem)}
                escolhido={dia === diaEscolhido}
                aoEscolher={() => aoEscolher(dia)}
              />
            </li>
          ))}
        </ul>
        <span className="hidden sm:contents">{proximaSemana}</span>
      </div>
    </section>
  );
}

// O hover acende a borda em mar, a cor do dia escolhido; no hoje, que já tem borda mar, clareia o fundo.
const ESTILO_DO_DIA: Record<SituacaoDoDia, { cartao: string; nome: string }> = {
  passou: { cartao: "border-passou bg-passou text-passou-texto hover:border-mar", nome: "text-passou-texto" },
  hoje: { cartao: "border-mar bg-cartao text-texto hover:bg-branco", nome: "font-bold text-mar" },
  por_vir: { cartao: "border-borda bg-cartao text-texto hover:border-mar", nome: "text-texto-suave" },
  fora_das_ferias: { cartao: "border-dashed border-borda text-texto-suave", nome: "text-texto-suave" },
};

const ESTILO_ESCOLHIDO = { cartao: "border-mar bg-mar text-branco", nome: "text-mar-claro" };

function BotaoDoDia({
  dia,
  situacao,
  escolhido,
  aoEscolher,
}: {
  dia: string;
  situacao: SituacaoDoDia;
  escolhido: boolean;
  aoEscolher: () => void;
}) {
  const estilo = escolhido ? ESTILO_ESCOLHIDO : ESTILO_DO_DIA[situacao];
  const ehHoje = situacao === "hoje";

  return (
    <button
      type="button"
      onClick={aoEscolher}
      disabled={situacao === "fora_das_ferias"}
      aria-pressed={escolhido}
      aria-current={ehHoje ? "date" : undefined}
      aria-label={rotuloDoDia(dia, situacao)}
      className={`flex h-[72px] w-full flex-col items-center justify-center gap-0.5 rounded-[14px] border-[1.5px] leading-tight transition disabled:opacity-60 sm:h-[92px] sm:gap-1 sm:rounded-[18px] ${estilo.cartao}`}
    >
      <span className={`text-menor font-semibold ${estilo.nome}`}>{ehHoje ? "hoje" : nomeCurtoDoDia(dia)}</span>
      <span className="font-titulo text-titulo-secao font-bold">{numeroDoDia(dia)}</span>
    </button>
  );
}

/** O leitor de tela ouve "quarta-feira, 23 de dezembro, hoje" em vez de "hoje 23". */
function rotuloDoDia(dia: string, situacao: SituacaoDoDia): string {
  const complemento = { hoje: ", hoje", passou: ", já passou", fora_das_ferias: ", fora das férias", por_vir: "" };
  return `${nomeDoDia(dia)}, ${dataPorExtenso(dia)}${complemento[situacao]}`;
}
