import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { connection } from "next/server";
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

  return (
    <html lang="pt-BR" className={`${fonteTitulo.variable} ${fonteTexto.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
