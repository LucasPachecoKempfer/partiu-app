import type { Metadata } from "next";
import { resumosDosDestinos } from "@/catalogo";
import { chaveDaIa, contasConfiguradas } from "@/servidor/ambiente";
import { TelaDoAssistente } from "./TelaDoAssistente";

export const metadata: Metadata = { title: "Assistente" };

/**
 * A tela do Assistente (prancha 04), aberta pelo botão de tela cheia do painel do Início. Tem a
 * barra própria no lugar da navbar, como no protótipo.
 */
export default function PaginaDoAssistente() {
  return (
    <TelaDoAssistente
      destinos={resumosDosDestinos()}
      // Só se há chave: a chave mesmo nunca sai do servidor.
      iaNoServidor={contasConfiguradas() && chaveDaIa() !== undefined}
    />
  );
}
