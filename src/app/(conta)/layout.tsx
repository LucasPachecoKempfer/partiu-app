import { getImageProps } from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Assinatura } from "@/componentes/Assinatura";
import { Logo } from "@/componentes/Logo";
import fotoDaPraia from "@/imagens/praia-de-fundo.jpg";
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
      <main className="w-full max-w-[480px] rounded-[28px] bg-cartao p-7 shadow-[0_24px_80px_rgb(16_22_24/0.45)] sm:p-10">
        <Link href="/" aria-label="Partiu, ir para o Início" className="inline-block">
          <Logo tamanho={34} />
        </Link>
        <ProvedorDoCaptcha chave={chaveDoCaptcha()}>{children}</ProvedorDoCaptcha>
      </main>
      {/* No canto de baixo da foto, dentro da margem: fora do cartão, para não parecer parte de Entrar. */}
      <Assinatura sobreFoto className="absolute bottom-2.5 right-5 sm:bottom-5 sm:right-6" />
    </div>
  );
}

/**
 * A foto da praia atrás do cartão, num <img> comum com os tamanhos otimizados do Next.
 * O <Image> do Next sempre escreve um atributo style no HTML (color: transparent e, com fill,
 * a posição), e a CSP de produção barra estilo inline: a foto ficava fora do lugar. Aqui o
 * posicionamento vem das classes. As outras fotos do app não têm o problema porque são
 * desenhadas no navegador, depois que o plano carrega, e não no HTML do servidor.
 *
 * A foto fica presa à janela (fixed), e não à altura do conteúdo: o cartão de cada tela tem
 * uma altura, e a foto, recortada de outro jeito, dava um pulo ao ir de Entrar para Criar conta.
 */
function FotoDoFundo() {
  const { props } = getImageProps({
    src: fotoDaPraia,
    alt: "",
    sizes: "100vw",
    preload: true,
    // A foto ocupa a tela toda: com a qualidade padrão (75), o céu e o mar ficavam borrados.
    quality: 90,
  });
  const { style: estiloInline, ...foto } = props;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- o <Image> traria o estilo inline barrado pela CSP */}
      <img {...foto} alt="" className="fixed inset-0 -z-10 size-full object-cover" />
      {/* Escurece a foto mais no centro, atrás do cartão, e menos nas bordas: o cartão claro se
          destaca e a paisagem continua aparecendo nos cantos. */}
      <div
        aria-hidden
        className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(31_42_46/0.6)_0%,rgb(31_42_46/0.35)_55%,rgb(31_42_46/0.15)_100%)]"
      />
    </>
  );
}
