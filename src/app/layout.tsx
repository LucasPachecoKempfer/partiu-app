import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
import { ProvedorDoRepositorio } from "@/repositorio/ProvedorDoRepositorio";
import { usuarioDaSessao } from "@/servidor/sessao";
import "./globals.css";

// As fontes são baixadas no build e servidas pelo próprio site (a CSP só permite font-src 'self').
const fonteTitulo = Bricolage_Grotesque({ variable: "--fonte-titulo", subsets: ["latin"] });
const fonteTexto = Plus_Jakarta_Sans({ variable: "--fonte-texto", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Partiu", template: "%s · Partiu" },
  description: "Planejador de férias: seus dias divididos em manhã, tarde e noite.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // A CSP usa um nonce novo a cada pedido (src/proxy.ts), então toda página é renderizada no pedido.
  await connection();
  // Com sessão, o plano fica na conta; sem sessão (ou sem as contas configuradas), neste navegador.
  const usuario = await usuarioDaSessao();

  return (
    <html lang="pt-BR" className={`${fonteTitulo.variable} ${fonteTexto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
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
