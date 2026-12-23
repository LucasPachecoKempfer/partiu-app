"use client";

import { useState, type FormEvent } from "react";
import { Botao } from "@/componentes/Botao";
import { CaixaDeDialogo } from "@/componentes/CaixaDeDialogo";
import { ESTILO_CAMPO, ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { ERRO_AO_SALVAR } from "@/ganchos/useCronograma";

const ID_TITULO = "titulo-renomear";
const ID_CAMPO = "renomear-nome";
const ID_ERRO = "renomear-erro";

/**
 * "Renomear atividade": o lápis ao lado da atividade abre esta caixa, com o nome atual já
 * selecionado para digitar por cima. Enter salva; Esc, Cancelar ou um clique fora deixam como
 * estava. Depois de salvar vem o aviso com Desfazer. Se não der para salvar, a caixa continua
 * aberta com o nome digitado, para tentar de novo.
 *
 * Numa cópia de "Repetir todo dia", dá para mudar também as próximas. Vem marcado: quem troca o
 * nome em geral quer o nome novo em todos os dias. As dos dias que já passaram ficam com o nome
 * antigo, como no apagar (copiasDaquiParaFrente).
 */
export function RenomearAtividade({
  tituloAtual,
  proximasDaSerie,
  aoRenomear,
  aoCancelar,
}: {
  /** O nome de agora; null com a caixa fechada. */
  tituloAtual: string | null;
  /** Quantas cópias de "Repetir todo dia" vêm depois desta. 0 fora de uma série. */
  proximasDaSerie: number;
  /** Grava e fecha a caixa; devolve false se não deu para salvar. */
  aoRenomear: (titulo: string, tambemAsProximas: boolean) => Promise<boolean>;
  aoCancelar: () => void;
}) {
  return (
    <CaixaDeDialogo aberta={tituloAtual !== null} aoFechar={aoCancelar} idDoTitulo={ID_TITULO}>
      {/* Montado de novo a cada abertura: o campo sempre começa com o nome da atividade da vez. */}
      {tituloAtual !== null && (
        <FormularioDoNome
          tituloAtual={tituloAtual}
          proximasDaSerie={proximasDaSerie}
          aoRenomear={aoRenomear}
          aoCancelar={aoCancelar}
        />
      )}
    </CaixaDeDialogo>
  );
}

function FormularioDoNome({
  tituloAtual,
  proximasDaSerie,
  aoRenomear,
  aoCancelar,
}: {
  tituloAtual: string;
  proximasDaSerie: number;
  aoRenomear: (titulo: string, tambemAsProximas: boolean) => Promise<boolean>;
  aoCancelar: () => void;
}) {
  const [nome, setNome] = useState(tituloAtual);
  const [tambemAsProximas, setTambemAsProximas] = useState(true);
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (salvando) return;
    const nomeNovo = nome.trim();
    if (!nomeNovo) {
      setErro("Escreva o nome da atividade.");
      return;
    }
    setSalvando(true);
    const salvou = await aoRenomear(nomeNovo, proximasDaSerie > 0 && tambemAsProximas);
    // Deu certo: a caixa já fechou. Não deu: fica aberta, com o nome e o erro.
    if (!salvou) {
      setErro(ERRO_AO_SALVAR);
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate>
      <div className="grid gap-4 px-6 pb-2 pt-6">
        <h2 id={ID_TITULO} className="text-titulo-cartao">
          Renomear atividade
        </h2>
        <div>
          <label htmlFor={ID_CAMPO} className={ESTILO_TITULO_PERGUNTA}>
            Nome
          </label>
          <input
            id={ID_CAMPO}
            data-foco-inicial
            value={nome}
            onChange={(evento) => {
              setNome(evento.target.value);
              setErro(undefined);
            }}
            maxLength={120}
            aria-invalid={Boolean(erro)}
            aria-describedby={erro ? ID_ERRO : undefined}
            className={ESTILO_CAMPO}
          />
          <MensagemDeErro id={ID_ERRO} texto={erro} />
        </div>
        {proximasDaSerie > 0 && (
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={tambemAsProximas}
              onChange={() => setTambemAsProximas(!tambemAsProximas)}
              className="mt-0.5 size-5 shrink-0 accent-mar"
            />
            <span>{textoDasProximas(proximasDaSerie)}</span>
          </label>
        )}
      </div>
      {/* No celular os botões ficam um sobre o outro, com o Salvar em cima, como na gaveta. */}
      <div className="flex flex-col-reverse gap-3 px-6 pb-6 pt-4 sm:flex-row sm:justify-end">
        <Botao variante="secundario" onClick={aoCancelar} disabled={salvando}>
          Cancelar
        </Botao>
        <Botao type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </Botao>
      </div>
    </form>
  );
}

/** "Mudar também no próximo dia" ou "Mudar também nos próximos 4 dias". */
function textoDasProximas(proximasDaSerie: number): string {
  if (proximasDaSerie === 1) return "Mudar também no próximo dia";
  return `Mudar também nos próximos ${proximasDaSerie} dias`;
}
