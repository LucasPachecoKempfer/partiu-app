import { getImageProps } from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/componentes/Logo";
import fotoDaPraia from "@/imagens/praia-provisoria.jpg";
import { chaveDoCaptcha, contasConfiguradas } from "@/servidor/ambiente";
import { ProvedorDoCaptcha } from "./Captcha";

/**
 * Entrar, Criar conta, Esqueci minha senha e o link dos e-mails (prancha 02 e telas 12 e 13):
 * um cartão no centro, sobre a foto da praia, sem a navbar. Sem as contas configuradas
 * (variáveis do Supabase ausentes), estas telas não existem.
 */
export default function LayoutDaConta({ children }: LayoutProps<"/">) {
  if (!contasConfiguradas()) notFound();

  return (
    <div className="relative isolate grid flex-1 place-items-center px-5 py-10 sm:py-16">
      <FotoDoFundo />
      <main className="w-full max-w-[480px] rounded-[28px] bg-cartao p-7 shadow-[0_20px_60px_rgb(31_42_46/0.18)] sm:p-10">
        <Link href="/" aria-label="Partiu, ir para o Início" className="inline-block">
          <Logo tamanho={34} />
        </Link>
        <ProvedorDoCaptcha chave={chaveDoCaptcha()}>{children}</ProvedorDoCaptcha>
      </main>
    </div>
  );
}

/**
 * A foto da praia atrás do cartão, num <img> comum com os tamanhos otimizados do Next.
 * O <Image> do Next sempre escreve um atributo style no HTML (color: transparent e, com fill,
 * a posição), e a CSP de produção barra estilo inline: a foto ficava fora do lugar. Aqui o
 * posicionamento vem das classes. As outras fotos do app não têm o problema porque são
 * desenhadas no navegador, depois que o plano carrega, e não no HTML do servidor.
 */
function FotoDoFundo() {
  const { props } = getImageProps({ src: fotoDaPraia, alt: "", sizes: "100vw", preload: true });
  const { style: estiloInline, ...foto } = props;
  // eslint-disable-next-line @next/next/no-img-element -- o <Image> traria o estilo inline barrado pela CSP
  return <img {...foto} alt="" className="absolute inset-0 -z-10 size-full object-cover" />;
}
