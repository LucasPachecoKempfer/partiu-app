import { resumosDosDestinos } from "@/catalogo";
import { AvisoDaPagina } from "@/componentes/AvisoDaPagina";
import { Assinatura } from "@/componentes/Assinatura";
import { Navbar } from "@/componentes/Navbar";
import { mensagemDoAvisoDepoisDeEntrar } from "@/servidor/acoes/mensagens-de-conta";
import { chaveDaIa, contasConfiguradas } from "@/servidor/ambiente";
import { usuarioDaSessao } from "@/servidor/sessao";
import { PainelInicio } from "./PainelInicio";

/**
 * `?aviso=senha-trocada` vem de quem acabou de criar a nova senha (salvarNovaSenha), e
 * `?pedir=sugestoes`, do "Pedir sugestões" da semana vazia, que abre o assistente no que falta planejar.
 */
export default async function Inicio({ searchParams }: PageProps<"/">) {
  // O nome da saudação vem da sessão, lida aqui no servidor (a navbar pergunta no mesmo pedido).
  const usuario = await usuarioDaSessao();
  const parametros = await searchParams;
  const aviso = mensagemDoAvisoDepoisDeEntrar(parametros.aviso);
  const comeco = parametros.pedir === "sugestoes" ? "falta_planejar" : "abertura";
  return (
    <>
      <Navbar ativo="/" />
      {/* Flex em coluna: no desktop, o Início estica até o fim da janela, com o Assistente crescendo. */}
      <main className="largura-da-pagina flex flex-1 flex-col pb-5 pt-6 sm:pt-[30px]">
        {/* Só o resumo dos destinos: os programas do destino da viagem chegam depois, sob demanda. */}
        <PainelInicio
          primeiroNome={usuario?.primeiroNome ?? null}
          destinos={resumosDosDestinos()}
          comeco={comeco}
          // Só se há chave: a chave mesmo nunca sai do servidor.
          iaNoServidor={contasConfiguradas() && chaveDaIa() !== undefined}
        />
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
      {aviso && <AvisoDaPagina mensagem={aviso} />}
    </>
  );
}
