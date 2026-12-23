import { BolinhaCategoria } from "@/componentes/BolinhaCategoria";
import { Botao } from "@/componentes/Botao";
import { Icone } from "@/componentes/Icone";
import { dataPorExtenso, nomeDoDia } from "@/dominio/datas";
import { ROTULO_TURNO, TURNO_NA_FRASE } from "@/dominio/tipos";
import type { FalhaAoSalvar } from "./dados-ferias";
import { contagemDoRascunho, type DiaNaTela, type ItemNaTela, type TurnoNaTela } from "./rascunho-do-assistente";
import type { RascunhoDoAssistente } from "./useRascunhoDoAssistente";

/**
 * Prancha 10, à direita: o rascunho do assistente para férias novas. "Salvar no cronograma"
 * grava as férias e o rascunho; "Prefiro montar do zero", só as férias.
 *
 * A partir de 1024 px o painel tem a altura da coluna do formulário e a lista rola por dentro,
 * para a página continuar cabendo na janela. O conteúdo fica num bloco absoluto: assim a lista
 * comprida não estica a linha da grade.
 */
export function PainelDoRascunho({
  rascunho,
  destinoLivre,
  salvando,
  falhaAoSalvar,
  feriasJaSalvas,
  aoMontarDoZero,
}: {
  rascunho: RascunhoDoAssistente;
  /** Destino fora do catálogo: o rascunho só tem as ideias genéricas, e o painel avisa. */
  destinoLivre: boolean;
  salvando: boolean;
  falhaAoSalvar: FalhaAoSalvar | null;
  /** As férias entraram e falta confirmar o rascunho: ele fica como está até salvar dar certo. */
  feriasJaSalvas: boolean;
  aoMontarDoZero: () => void;
}) {
  const travado = feriasJaSalvas || salvando;
  return (
    <aside
      aria-labelledby="titulo-do-rascunho"
      className="relative overflow-hidden rounded-[28px] border border-borda bg-cartao lg:min-h-[560px] lg:self-stretch"
    >
      <div className="flex flex-col lg:absolute lg:inset-0">
        <CabecalhoDoRascunho rascunho={rascunho} destinoLivre={destinoLivre} />

        <div className="relative max-h-[70vh] flex-1 overflow-y-auto px-5 sm:px-7 lg:max-h-none">
          {rascunho.datasValidas ? (
            rascunho.dias.map((dia) => <DiaDoRascunho key={dia.data} dia={dia} rascunho={rascunho} travado={travado} />)
          ) : (
            <p className="py-6 text-texto-suave">Escolha as datas para ver o rascunho.</p>
          )}
          {/* A lista some aos poucos no fim, como na prancha, mostrando que há mais para rolar. */}
          <div aria-hidden="true" className="pointer-events-none sticky bottom-0 h-8 bg-linear-to-t from-cartao" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borda px-5 py-5 sm:px-7">
          {/* Depois da falha, é a saída de quem não quer tentar de novo: as férias já estão salvas, e
              o rascunho pode ter entrado, então o botão não promete um cronograma vazio. */}
          <Botao variante="texto" onClick={aoMontarDoZero} disabled={salvando}>
            {feriasJaSalvas ? "Seguir sem tentar de novo" : "Prefiro montar do zero"}
          </Botao>
          <div className="flex flex-wrap gap-3">
            <Botao variante="secundario" onClick={rascunho.gerarDeNovo} disabled={!rascunho.datasValidas || travado}>
              <Icone nome="de_novo" />
              Gerar de novo
            </Botao>
            <Botao type="submit" disabled={salvando}>
              {salvando ? "Salvando…" : "Salvar no cronograma"}
            </Botao>
          </div>
          {falhaAoSalvar && (
            <p role="alert" className="w-full text-menor font-semibold text-coral-texto">
              {MENSAGEM_DA_FALHA[falhaAoSalvar]}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}

/**
 * As férias e o rascunho são gravados um depois do outro. Se só o rascunho falhou, as férias já
 * estão salvas: quem desistir encontra férias vazias no Início, e precisa saber disso.
 *
 * A resposta pode se perder depois de o servidor gravar, então a tela não afirma que o rascunho
 * não entrou. Por isso ele trava até a pessoa tentar de novo: tentar de novo grava os mesmos itens,
 * com as mesmas ids, e não deixa no cronograma um programa que ela tirou depois, nem uma cópia
 * do rascunho com outras datas. Sem sessão, quem fala é o aviso de Entrar (avisoQuandoASessaoAcaba).
 */
const MENSAGEM_DA_FALHA: Record<FalhaAoSalvar, string> = {
  ferias: "Não deu para salvar. Tente de novo.",
  rascunho:
    "As férias foram salvas, mas não deu para confirmar que o rascunho entrou no cronograma. Ele fica como está até você tentar de novo.",
};

function CabecalhoDoRascunho({ rascunho, destinoLivre }: { rascunho: RascunhoDoAssistente; destinoLivre: boolean }) {
  return (
    <div className="border-b border-borda px-5 pb-5 pt-6 sm:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-do-rascunho" className="flex items-center gap-2.5 text-titulo-secao">
          <Icone nome="brilho" tamanho={26} className="text-mar" />
          Rascunho do assistente
        </h2>
        {rascunho.datasValidas && (
          <span className="rounded-full bg-chip px-3.5 py-1.5 text-menor font-semibold">
            {contagemDoRascunho(rascunho.dias.length, rascunho.quantidade)}
          </span>
        )}
      </div>
      <p className="mt-2 text-texto-suave">
        Tire o que não quiser e adicione o que faltar. Nada entra no cronograma antes de você salvar.
      </p>
      {destinoLivre && (
        <p className="mt-2 text-menor text-texto-suave">
          Este destino ainda não está no catálogo, então o rascunho usa ideias que servem em qualquer lugar.
        </p>
      )}
    </div>
  );
}

type Travado = { travado: boolean };

function DiaDoRascunho({ dia, rascunho, travado }: { dia: DiaNaTela; rascunho: RascunhoDoAssistente } & Travado) {
  const titulo = tituloDoDia(dia.data);
  return (
    <section aria-label={titulo} className="border-b border-borda py-5 last-of-type:border-b-0">
      <h3 className="text-titulo-cartao">{titulo}</h3>
      {dia.diaTodo ? (
        <div className="mt-3">
          <p className="flex items-center gap-2 text-menor font-semibold text-texto-suave">
            <Icone nome="cal" tamanho={18} />
            Dia todo
          </p>
          <ul className="mt-1">
            <LinhaDoItem item={dia.diaTodo} aoTirar={rascunho.tirar} travado={travado} />
          </ul>
        </div>
      ) : (
        dia.turnos.map((turno) => (
          <TurnoDoRascunho key={turno.turno} data={dia.data} turno={turno} rascunho={rascunho} travado={travado} />
        ))
      )}
    </section>
  );
}

function TurnoDoRascunho({
  data,
  turno,
  rascunho,
  travado,
}: { data: string; turno: TurnoNaTela; rascunho: RascunhoDoAssistente } & Travado) {
  const rotuloDoMais = `Acrescentar um programa ${TURNO_NA_FRASE[turno.turno]}, ${tituloDoDia(data).toLowerCase()}`;
  const situacao = situacaoSemOMais(turno);
  return (
    <div className="mt-3">
      <p className="flex items-center gap-2 text-menor font-semibold text-texto-suave">
        <Icone nome={turno.turno} tamanho={18} />
        {/* O nome e a situação no mesmo span: o gap do flex poria um espaço antes da vírgula. */}
        <span>
          {ROTULO_TURNO[turno.turno]}
          {situacao && <span className="font-normal">, {situacao}</span>}
        </span>
        {!situacao && (
          <BotaoMais
            rotulo={rotuloDoMais}
            semPrograma={!rascunho.sobraPrograma[turno.turno]}
            travado={travado}
            aoTocar={() => rascunho.acrescentar({ data, turno: turno.turno })}
          />
        )}
      </p>
      {turno.itens.length > 0 && (
        <ul className="mt-1">
          {turno.itens.map((item) => (
            <LinhaDoItem key={item.programa.id} item={item} aoTirar={rascunho.tirar} travado={travado} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Turno ocupado ou que já começou fica sem o +, porque o rascunho não mexe nele. */
function situacaoSemOMais(turno: TurnoNaTela): string | null {
  if (turno.ocupado) return "ocupado";
  if (turno.jaComecou) return "já começou";
  return null;
}

/** O + pequeno ao lado do nome do turno. Sem programa que sirva, fica apagado e diz por quê. */
function BotaoMais({
  rotulo,
  semPrograma,
  travado,
  aoTocar,
}: { rotulo: string; semPrograma: boolean; aoTocar: () => void } & Travado) {
  return (
    <button
      type="button"
      onClick={aoTocar}
      disabled={semPrograma || travado}
      aria-label={rotulo}
      title={semPrograma ? "Não sobrou programa para este turno" : rotulo}
      className="ml-1 inline-flex size-8 items-center justify-center rounded-[10px] bg-mar-claro text-mar transition not-disabled:hover:brightness-95 disabled:opacity-40"
    >
      <Icone nome="mais" tamanho={18} />
    </button>
  );
}

function LinhaDoItem({ item, aoTirar, travado }: { item: ItemNaTela; aoTirar: (item: ItemNaTela) => void } & Travado) {
  const { programa } = item;
  return (
    <li className="flex items-center gap-3 py-1 pl-1">
      <BolinhaCategoria categoria={programa.categoria} />
      <span className="min-w-0 flex-1">{programa.titulo}</span>
      {item.horario && <span className="tabular-nums text-texto-suave">{item.horario}</span>}
      <button
        type="button"
        onClick={() => aoTirar(item)}
        disabled={travado}
        aria-label={`Tirar ${programa.titulo}`}
        title="Tirar do rascunho"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-[10px] text-texto-suave transition not-disabled:hover:bg-chip not-disabled:hover:text-texto disabled:opacity-40"
      >
        <Icone nome="x" tamanho={18} />
      </button>
    </li>
  );
}

/** "Sábado, 19 de dezembro". */
function tituloDoDia(data: string): string {
  const nome = nomeDoDia(data);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)}, ${dataPorExtenso(data)}`;
}

