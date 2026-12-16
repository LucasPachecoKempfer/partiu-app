import { Botao } from "@/componentes/Botao";
import { periodoDaViagem } from "@/dominio/datas";
import { datasSaoValidas } from "@/dominio/periodo";
import { ROTULO_GOSTO, ROTULO_QUEM_VAI, ROTULO_RITMO, type Gosto } from "@/dominio/tipos";
import { useModoDoPlano } from "@/repositorio/ProvedorDoRepositorio";
import type { RascunhoDasFerias } from "./dados-ferias";

/**
 * Painel da direita: como as férias estão ficando e o botão de salvar.
 * Só para férias que já existem: as novas têm aqui o rascunho do assistente (PainelDoRascunho).
 */
export function ResumoFerias({
  rascunho,
  turnosOcupados,
  salvando,
  falhouAoSalvar,
}: {
  rascunho: RascunhoDasFerias;
  turnosOcupados: number;
  salvando: boolean;
  falhouAoSalvar: boolean;
}) {
  const ritmo = ROTULO_RITMO[rascunho.ritmo];
  const modo = useModoDoPlano();
  const { data_inicio: inicio, data_fim: fim } = rascunho;

  const linhas = [
    { rotulo: "Quando", valor: datasSaoValidas(inicio, fim) ? periodoDaViagem(inicio, fim) : "Escolha as datas" },
    { rotulo: "Quem vai", valor: rascunho.quem_vai ? ROTULO_QUEM_VAI[rascunho.quem_vai] : "Não marcado" },
    { rotulo: "Ritmo", valor: `${ritmo.nome}, ${ritmo.descricao}` },
    { rotulo: "Gostos", valor: textoDosGostos(rascunho.gostos) },
    { rotulo: "Turnos ocupados", valor: contarTurnos(turnosOcupados) },
  ];

  return (
    <aside className="overflow-hidden rounded-[28px] border border-borda bg-cartao lg:sticky lg:top-6">
      <div className="px-5 pb-6 pt-6 sm:px-7">
        <h2 className="text-titulo-secao">{rascunho.nome_destino.trim() || "Suas férias"}</h2>
        {/* No celular cada rótulo fica em cima do valor; a partir de 640 px, lado a lado. */}
        <dl className="mt-5 grid gap-y-3 sm:grid-cols-[max-content_1fr] sm:gap-x-8">
          {linhas.map((linha) => (
            <div key={linha.rotulo} className="sm:contents">
              <dt className="text-menor text-texto-suave sm:text-corpo">{linha.rotulo}</dt>
              <dd>{linha.valor}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-borda px-5 py-5 sm:px-7">
        <p className="text-menor text-texto-suave">
          {modo === "conta" ? "O plano fica salvo na sua conta." : "Sem conta, o plano fica salvo neste navegador."}
        </p>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar férias"}
        </Botao>
      </div>

      {falhouAoSalvar && (
        <p role="alert" className="px-5 pb-5 text-menor font-semibold text-coral-texto sm:px-7">
          Não deu para salvar. Tente de novo.
        </p>
      )}
    </aside>
  );
}

/** "Praia, Comer bem", na ordem em que a pessoa marcou. */
function textoDosGostos(gostos: readonly Gosto[]): string {
  if (gostos.length === 0) return "Nenhum marcado";
  return gostos.map((gosto) => ROTULO_GOSTO[gosto]).join(", ");
}

function contarTurnos(quantidade: number) {
  if (quantidade === 0) return "Nenhum";
  return quantidade === 1 ? "1 turno" : `${quantidade} turnos`;
}
