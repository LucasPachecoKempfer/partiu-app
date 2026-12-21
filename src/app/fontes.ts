import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";

// As fontes são baixadas no build e servidas pelo próprio site (a CSP só permite font-src 'self').
// Ficam num arquivo à parte porque o layout raiz e o global-error.tsx desenham cada um o seu <html>.
const fonteTitulo = Bricolage_Grotesque({ variable: "--fonte-titulo", subsets: ["latin"] });
const fonteTexto = Plus_Jakarta_Sans({ variable: "--fonte-texto", subsets: ["latin"] });

/** As classes do <html>: as variáveis das duas fontes e o que vale para o site inteiro. */
export const CLASSES_DO_HTML = `${fonteTitulo.variable} ${fonteTexto.variable} h-full antialiased`;

/** As classes do <body>: o rodapé fica embaixo mesmo em página curta. */
export const CLASSES_DO_BODY = "flex min-h-full flex-col";
