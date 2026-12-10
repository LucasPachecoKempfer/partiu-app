import { Botao } from "@/componentes/Botao";
import { periodoDaViagem } from "@/dominio/datas";
import { datasSaoValidas } from "@/dominio/periodo";
import { ROTULO_QUEM_VAI, ROTULO_RITMO } from "@/dominio/tipos";
import type { RascunhoDasFerias } from "./dados-ferias";

/**
 * Painel da direita: como as férias estão ficando e o botão de salvar.
 * Na prancha 10 aqui fica o rascunho do assistente, que chega na etapa 4.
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
  const { data_inicio: inicio, data_fim: fim } = rascunho;

  const linhas = [
    { rotulo: "Quando", valor: datasSaoValidas(inicio, fim) ? periodoDaViagem(inicio, fim) : "Escolha as datas" },
    { rotulo: "Quem vai", valor: rascunho.quem_vai ? ROTULO_QUEM_VAI[rascunho.quem_vai] : "Não marcado" },
    { rotulo: "Ritmo", valor: `${ritmo.nome}, ${ritmo.descricao}` },
    { rotulo: "Gostos", valor: rascunho.gostos.length > 0 ? rascunho.gostos.join(", ") : "Nenhum marcado" },
    { rotulo: "Turnos ocupados", valor: contarTurnos(turnosOcupados) },
  ];

  return (
    <aside className="sticky top-6 overflow-hidden rounded-[28px] border border-borda bg-cartao">
      <div className="px-7 pb-6 pt-6">
        <h2 className="text-titulo-secao">{rascunho.nome_destino.trim() || "Suas férias"}</h2>
        <dl className="mt-5 grid grid-cols-[max-content_1fr] gap-x-8 gap-y-3">
          {linhas.map((linha) => (
            <div key={linha.rotulo} className="contents">
              <dt className="text-texto-suave">{linha.rotulo}</dt>
              <dd>{linha.valor}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-borda px-7 py-5">
        <p className="text-menor text-texto-suave">Sem conta, o plano fica salvo neste navegador.</p>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar férias"}
        </Botao>
      </div>

      {falhouAoSalvar && (
        <p role="alert" className="px-7 pb-5 text-menor font-semibold text-coral-texto">
          Não deu para salvar. Tente de novo.
        </p>
      )}
    </aside>
  );
}

function contarTurnos(quantidade: number) {
  if (quantidade === 0) return "Nenhum";
  return quantidade === 1 ? "1 turno" : `${quantidade} turnos`;
}
