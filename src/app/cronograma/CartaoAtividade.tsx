import { BolinhaCategoria } from "@/componentes/BolinhaCategoria";
import { BotaoApagar, BotaoRenomear } from "@/componentes/BotoesDaAtividade";
import { Botao } from "@/componentes/Botao";
import { Etiqueta } from "@/componentes/Etiqueta";
import { Icone } from "@/componentes/Icone";
import type { Categoria, Turno } from "@/dominio/tipos";
import { horarioCurto } from "@/dominio/turnos";
import type { Atividade } from "@/repositorio/tipos";

/** O que dá para fazer com uma atividade no cronograma. Renomear e apagar abrem uma pergunta antes. */
export type AcoesDaAtividade = {
  aoMarcarFeita: (atividade: Atividade, feita: boolean) => void;
  aoRenomear: (atividade: Atividade) => void;
  aoApagar: (atividade: Atividade) => void;
};

/**
 * Uma atividade no cronograma: bolinha da categoria, título, horário e local, o lápis, a lixeira
 * e o círculo de feita. A do turno de agora fica em destaque (fundo mar); a feita fica riscada e sem fundo.
 */
export function CartaoAtividade({
  atividade,
  emAndamento,
  acoes,
}: {
  atividade: Atividade;
  emAndamento: boolean;
  acoes: AcoesDaAtividade;
}) {
  const feita = atividade.estado === "feita";
  const destaque = emAndamento && !feita;
  const detalhe = [atividade.horario && horarioCurto(atividade.horario), atividade.local]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      className={`flex items-center gap-3 rounded-[18px] border px-4 py-4 sm:gap-4 sm:px-[22px] sm:py-[18px] ${
        destaque ? "border-mar bg-mar text-branco" : feita ? "border-borda" : "border-borda bg-cartao"
      }`}
    >
      <Bolinha atividade={atividade} sobreMar={destaque} />

      <div className="min-w-0 flex-1">
        <p className={`font-bold ${feita ? "text-texto-suave line-through" : ""}`}>{atividade.titulo}</p>
        {detalhe && (
          <p className={`text-menor ${destaque ? "text-mar-claro" : "text-texto-suave"}`}>{detalhe}</p>
        )}
        {atividade.estado === "ficou_para_tras" && (
          <span className="mt-2 inline-block">
            <Etiqueta tipo="atrasada">Ficou para trás</Etiqueta>
          </span>
        )}
      </div>

      <div className="flex shrink-0 gap-1">
        <BotaoRenomear titulo={atividade.titulo} sobreMar={destaque} aoClicar={() => acoes.aoRenomear(atividade)} />
        <BotaoApagar titulo={atividade.titulo} sobreMar={destaque} aoClicar={() => acoes.aoApagar(atividade)} />
      </div>
      <button
        type="button"
        onClick={() => acoes.aoMarcarFeita(atividade, !feita)}
        aria-pressed={feita}
        aria-label={`Feita: ${atividade.titulo}`}
        className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-branco transition ${
          feita ? "border-mar bg-mar" : destaque ? "border-branco/55" : "border-borda hover:border-mar"
        }`}
      >
        {feita && <Icone nome="ok" tamanho={16} />}
      </button>
    </div>
  );
}

/** A atividade que está sendo criada na gaveta, onde ela vai entrar. Nada foi gravado ainda. */
export type Previa = { titulo: string; categoria: Categoria | null; turno: Turno | null };

/** Cartão tracejado "Vai entrar aqui" das pranchas 07 e 08, atrás da gaveta aberta. */
export function CartaoPrevia({ previa }: { previa: Previa }) {
  return (
    <div className="flex items-center gap-3 rounded-[18px] border-2 border-dashed border-mar bg-cartao px-4 py-4 sm:gap-4 sm:px-[22px] sm:py-[18px]">
      {previa.categoria ? (
        <BolinhaCategoria categoria={previa.categoria} />
      ) : (
        <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-mar" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-bold">{previa.titulo.trim() || "Nova atividade"}</p>
        <p className="text-menor font-semibold text-mar">
          {previa.turno ? "Vai entrar aqui" : "Vai ocupar a manhã, a tarde e a noite"}
        </p>
      </div>
    </div>
  );
}

/**
 * Um item do Se der tempo que prefere este turno, que está livre. Sem assistente (MVP), a
 * sugestão aparece no próprio cronograma, com as ações do cartão de sugestão da prancha 03.
 */
export function CartaoSugestao({
  atividade,
  aoAdicionar,
  aoDispensar,
}: {
  atividade: Atividade;
  aoAdicionar: () => void;
  aoDispensar: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-[18px] border-2 border-dashed border-mar/40 bg-mar-claro/50 px-4 py-4 sm:gap-x-4 sm:px-[22px] sm:py-[14px]">
      <Bolinha atividade={atividade} sobreMar={false} />
      {/* Sem espaço para o texto (celular), os botões descem para a linha de baixo. */}
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-bold">{atividade.titulo}</p>
        <p className="text-menor text-texto-suave">Estava no Se der tempo, e este turno está livre.</p>
      </div>
      <div className="ml-auto flex gap-2">
        <Botao variante="secundario" compacto onClick={aoDispensar} aria-label={`Agora não: ${atividade.titulo}`}>
          Agora não
        </Botao>
        <Botao compacto onClick={aoAdicionar} aria-label={`Adicionar ${atividade.titulo} neste turno`}>
          Adicionar
        </Botao>
      </div>
    </div>
  );
}

/** A categoria é opcional; sem ela, um círculo vazio guarda o alinhamento. */
function Bolinha({ atividade, sobreMar }: { atividade: Atividade; sobreMar: boolean }) {
  if (!atividade.categoria) {
    return <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2 border-borda" />;
  }
  return (
    <span className={`inline-flex shrink-0 rounded-full ${sobreMar ? "ring-2 ring-branco" : ""}`}>
      <BolinhaCategoria categoria={atividade.categoria} />
    </span>
  );
}
