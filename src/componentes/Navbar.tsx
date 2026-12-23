import Link from "next/link";
import { sair } from "@/servidor/acoes/conta";
import { contasConfiguradas } from "@/servidor/ambiente";
import { usuarioDaSessao, type UsuarioDaSessao } from "@/servidor/sessao";
import { AvisoDoPlanoNoNavegador } from "./AvisoDoPlanoNoNavegador";
import { AvisoSemConta } from "./AvisoSemConta";
import { BarraDeNavegacao } from "./BarraDeNavegacao";
import { TextoDoSair } from "./TextoDoSair";

/**
 * A navbar das páginas: a barra do protótipo com a conta à direita. Sem sessão, um "Entrar";
 * com sessão, a inicial do nome, que abre o menu com Sair. Sem as contas ligadas, fica o "?".
 * Sem sessão, embaixo da barra vem o aviso "Você está sem conta"; sem as contas ligadas, não,
 * porque não haveria conta para criar. Com sessão, o aviso de quando o plano deste navegador
 * ainda não foi para a conta.
 */
export async function Navbar({ ativo }: { ativo?: string }) {
  if (!contasConfiguradas()) return <BarraDeNavegacao ativo={ativo} />;
  const usuario = await usuarioDaSessao();
  if (usuario) {
    return (
      <>
        <BarraDeNavegacao ativo={ativo} conta={<MenuDaConta usuario={usuario} />} />
        <AvisoDoPlanoNoNavegador />
      </>
    );
  }
  return (
    <>
      <BarraDeNavegacao ativo={ativo} conta={<LinkEntrar />} />
      <AvisoSemConta />
    </>
  );
}

function LinkEntrar() {
  return (
    <Link
      href="/entrar"
      className="inline-flex h-[42px] items-center rounded-full border-[1.5px] border-borda bg-cartao px-4 font-semibold hover:bg-branco"
    >
      Entrar
    </Link>
  );
}

/**
 * A inicial da pessoa num círculo mar. Tocar abre o nome, o e-mail, Perfil e conta e o Sair.
 * <details> funciona no teclado e mesmo antes do JavaScript carregar.
 */
function MenuDaConta({ usuario }: { usuario: UsuarioDaSessao }) {
  const inicial = usuario.nome.trim().charAt(0).toLocaleUpperCase("pt-BR") || "?";
  return (
    <details className="relative">
      <summary
        aria-label={`Conta de ${usuario.nome}`}
        className="inline-flex size-[42px] cursor-pointer list-none items-center justify-center rounded-full bg-mar font-semibold text-branco [&::-webkit-details-marker]:hidden"
      >
        {inicial}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-cartao border border-borda bg-cartao p-4 shadow-[0_12px_32px_rgb(31_42_46/0.14)]">
        <p className="truncate font-semibold">{usuario.nome}</p>
        {usuario.email !== usuario.nome && <p className="truncate text-menor text-texto-suave">{usuario.email}</p>}
        <Link href="/conta" className="mt-3 block border-t border-borda pt-3 font-semibold text-mar hover:underline">
          Perfil e conta
        </Link>
        <form action={sair} className="mt-3">
          <button type="submit" className="font-semibold text-mar hover:underline">
            <TextoDoSair>Sair</TextoDoSair>
          </button>
        </form>
      </div>
    </details>
  );
}
