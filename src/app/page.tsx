import { Navbar } from "@/componentes/Navbar";
import { usuarioDaSessao } from "@/servidor/sessao";
import { PainelInicio } from "./PainelInicio";

export default async function Inicio() {
  // O nome da saudação vem da sessão, lida aqui no servidor (a navbar pergunta no mesmo pedido).
  const usuario = await usuarioDaSessao();
  return (
    <>
      <Navbar ativo="/" />
      {/* Flex em coluna: no desktop, o Início estica até o fim da janela, com o Assistente crescendo. */}
      <main className="largura-da-pagina flex flex-1 flex-col pb-10 pt-6 sm:pt-[30px]">
        <PainelInicio primeiroNome={usuario?.primeiroNome ?? null} />
      </main>
    </>
  );
}
