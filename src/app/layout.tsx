import type { Metadata } from "next";
import { connection } from "next/server";
import { AcertarTamanhoDoTexto } from "@/componentes/AcertarTamanhoDoTexto";
import { AUTOR } from "@/componentes/Assinatura";
import { atributoDoTamanho } from "@/dominio/tamanho-do-texto";
import { ProvedorDoRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import { usuarioDaSessao } from "@/servidor/sessao";
import { tamanhoDoTextoDaConta } from "@/servidor/tamanho-do-texto-da-conta";
import { CLASSES_DO_BODY, CLASSES_DO_HTML } from "./fontes";
import "./globals.css";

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
      className={CLASSES_DO_HTML}
      data-texto={tamanhoDaConta ? atributoDoTamanho(tamanhoDaConta) : undefined}
    >
      <body className={CLASSES_DO_BODY}>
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
