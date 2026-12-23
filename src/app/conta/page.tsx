import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { Assinatura } from "@/componentes/Assinatura";
import { AvisoDaPagina } from "@/componentes/AvisoDaPagina";
import { Navbar } from "@/componentes/Navbar";
import { TextoDoSair } from "@/componentes/TextoDoSair";
import { sair } from "@/servidor/acoes/conta";
import { mensagemDoAvisoDepoisDeEntrar } from "@/servidor/acoes/mensagens-de-conta";
import { contasConfiguradas } from "@/servidor/ambiente";
import { usuarioDaSessao } from "@/servidor/sessao";
import { BaixarMeusDados } from "./BaixarMeusDados";
import { ExcluirConta } from "./ExcluirConta";

export const metadata = { title: "Perfil e conta" };

/**
 * Perfil e conta (tela 14, versão enxuta): quem é a pessoa, baixar os dados e apagar a conta
 * (LGPD). Preferências, horários dos turnos e notificações da tela 14 entram depois.
 * Sem as contas ligadas, a página não existe; sem sessão, leva para Entrar.
 * `?aviso=senha-trocada` vem de quem saiu para entrar de novo e criou uma nova senha no caminho.
 */
export default async function PaginaDaConta({ searchParams }: PageProps<"/conta">) {
  if (!contasConfiguradas()) notFound();
  const usuario = await usuarioDaSessao();
  if (!usuario) redirect("/entrar");
  const aviso = mensagemDoAvisoDepoisDeEntrar((await searchParams).aviso);

  const inicial = usuario.nome.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?";
  return (
    <>
      <Navbar />
      <main className="largura-da-pagina flex-1 pb-5 pt-6 sm:pt-[30px]">
        <div className="mx-auto grid max-w-[720px] gap-4">
          <h1 className="text-titulo-pagina">Perfil e conta</h1>

          <section aria-label="Quem você é" className={`${ESTILO_DO_CARTAO} flex items-center gap-4`}>
            <span
              aria-hidden="true"
              className="grid size-16 shrink-0 place-items-center rounded-full bg-mar font-titulo text-[28px] font-bold text-branco"
            >
              {inicial}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-titulo-cartao">{usuario.nome}</h2>
              {usuario.email !== usuario.nome && <p className="truncate text-texto-suave">{usuario.email}</p>}
            </div>
          </section>

          <Cartao titulo="Seus dados">
            <p className="text-texto-suave">
              Um arquivo com a sua conta, as viagens, as atividades, os turnos ocupados e as entradas na conta dos
              últimos 90 dias, para guardar ou levar para outro lugar.
            </p>
            <BaixarMeusDados />
          </Cartao>

          <Cartao titulo="Sair">
            <p className="text-texto-suave">O plano continua salvo na conta para quando você entrar de novo.</p>
            <form action={sair}>
              <button type="submit" className="font-semibold text-mar hover:underline">
                <TextoDoSair>Sair da conta</TextoDoSair>
              </button>
            </form>
          </Cartao>

          <Cartao titulo="Excluir conta" perigo>
            <ExcluirConta />
          </Cartao>
        </div>
      </main>
      <Assinatura className="largura-da-pagina pb-3" />
      {aviso && <AvisoDaPagina mensagem={aviso} />}
    </>
  );
}

const ESTILO_DO_CARTAO = "rounded-painel border border-borda bg-cartao p-5 sm:p-6";

function Cartao({ titulo, perigo = false, children }: { titulo: string; perigo?: boolean; children: ReactNode }) {
  const idDoTitulo = `cartao-${titulo.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={idDoTitulo} className={`${ESTILO_DO_CARTAO} grid justify-items-start gap-3`}>
      <h2 id={idDoTitulo} className={`text-titulo-cartao ${perigo ? "text-coral-texto" : ""}`}>
        {titulo}
      </h2>
      {children}
    </section>
  );
}
