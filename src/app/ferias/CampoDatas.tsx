import { Etiqueta } from "@/componentes/Etiqueta";
import { ESTILO_TITULO_PERGUNTA, MensagemDeErro } from "@/componentes/Formulario";
import { quantidadeDeDias } from "@/dominio/datas";
import { datasSaoValidas } from "@/dominio/periodo";

/** O formulário foca este campo quando as datas têm problema. */
export const ID_CAMPO_IDA = "data-ida";
const ID_ERRO_DATAS = "erro-datas";

const ESTILO_CAMPO =
  "h-[52px] w-full rounded-botao border-[1.5px] border-borda bg-cartao px-4 text-texto";

/** "Quando?": ida, volta e quantos dias dá. */
export function CampoDatas({
  inicio,
  fim,
  aoMudarInicio,
  aoMudarFim,
  erro,
}: {
  inicio: string;
  fim: string;
  aoMudarInicio: (data: string) => void;
  aoMudarFim: (data: string) => void;
  erro?: string;
}) {
  const dias = datasSaoValidas(inicio, fim) ? quantidadeDeDias(inicio, fim) : null;
  // A mensagem fica ligada aos dois campos: o leitor de tela lê o motivo ao entrar em qualquer um.
  const descricaoDoErro = erro ? ID_ERRO_DATAS : undefined;

  return (
    <fieldset>
      <legend className={ESTILO_TITULO_PERGUNTA}>Quando?</legend>
      <div className="grid grid-cols-2 items-center gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
        <input
          id={ID_CAMPO_IDA}
          type="date"
          aria-label="Ida"
          value={inicio}
          onChange={(evento) => aoMudarInicio(evento.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={descricaoDoErro}
          className={ESTILO_CAMPO}
        />
        <input
          type="date"
          aria-label="Volta"
          value={fim}
          min={inicio || undefined}
          onChange={(evento) => aoMudarFim(evento.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={descricaoDoErro}
          className={ESTILO_CAMPO}
        />
        {/* Espaço reservado mesmo sem datas, para os campos não mudarem de largura. */}
        <span className="col-span-2 sm:col-span-1 sm:min-w-[76px]">
          {dias && <Etiqueta tipo="turno">{dias === 1 ? "1 dia" : `${dias} dias`}</Etiqueta>}
        </span>
      </div>
      <MensagemDeErro id={ID_ERRO_DATAS} texto={erro} />
    </fieldset>
  );
}
