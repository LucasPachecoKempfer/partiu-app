import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/componentes/Logo";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import { contasConfiguradas } from "@/servidor/ambiente";

/**
 * Entrar, Criar conta, Esqueci minha senha e o link dos e-mails (prancha 02 e telas 12 e 13):
 * um cartão no centro, sobre a foto da praia, sem a navbar. Sem as contas configuradas
 * (variáveis do Supabase ausentes), estas telas não existem.
 */
export default function LayoutDaConta({ children }: LayoutProps<"/">) {
  if (!contasConfiguradas()) notFound();

  return (
    <div className="relative isolate grid flex-1 place-items-center px-5 py-10 sm:py-16">
      <Image src={fotoDaPraia} alt="" fill preload sizes="100vw" placeholder="blur" className="-z-10 object-cover" />
      <main className="w-full max-w-[480px] rounded-[28px] bg-cartao p-7 shadow-[0_20px_60px_rgb(31_42_46/0.18)] sm:p-10">
        <Link href="/" aria-label="Partiu, ir para o Início" className="inline-block">
          <Logo tamanho={34} />
        </Link>
        {children}
      </main>
    </div>
  );
}
