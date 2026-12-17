import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import { AcertarTamanhoDoTexto } from "@/componentes/AcertarTamanhoDoTexto";
import { AUTOR } from "@/componentes/Assinatura";
import { atributoDoTamanho } from "@/dominio/tamanho-do-texto";
import { ProvedorDoRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import { usuarioDaSessao } from "@/servidor/sessao";
import { tamanhoDoTextoDaConta } from "@/servidor/tamanho-do-texto-da-conta";
import "./globals.css";

// As fontes são baixadas no build e servidas pelo próprio site (a CSP só permite font-src 'self').
const fonteTitulo = Bricolage_Grotesque({ variable: "--fonte-titulo", subsets: ["latin"] });
const fonteTexto = Plus_Jakarta_Sans({ variable: "--fonte-texto", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Partiu", template: "%s · Partiu" },
  description: "Planejador de férias: seus dias divididos em manhã, tarde e noite.",
  authors: [{ name: AUTOR.nome, url: AUTOR.endereco }],
  creator: AUTOR.nome,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // A CSP usa um nonce novo a cada pedido (src/proxy.ts), então toda página é renderizada no pedido.
  await connection();
  // Com sessão, o plano fica na conta; sem sessão (ou sem as contas configuradas), neste navegador.
  const usuario = await usuarioDaSessao();
  // Com conta, a página já abre no tamanho de texto da conta; sem conta, o botão Aa aplica o deste navegador.
  const tamanhoDaConta = usuario ? await tamanhoDoTextoDaConta() : null;

  return (
    <html
      lang="pt-BR"
      className={`${fonteTitulo.variable} ${fonteTexto.variable} h-full antialiased`}
      data-texto={tamanhoDaConta ? atributoDoTamanho(tamanhoDaConta) : undefined}
    >
      <body className="flex min-h-full flex-col">
        <AcertarTamanhoDoTexto daConta={tamanhoDaConta} />
        <ProvedorDoRepositorio
          modo={usuario ? "conta" : "navegador"}
          contaId={usuario?.id}
          emailDaConta={usuario?.email}
        >
          {children}
        </ProvedorDoRepositorio>
      </body>
    </html>
  );
}
