import { confirmacaoDeLink } from "@/esquemas/conta";
import { TituloDaConta } from "../pecas";
import { FormularioConfirmar } from "./FormularioConfirmar";

export const metadata = { title: "Confirmar" };

/** A página que o link dos e-mails abre (supabase/templates). Abrir não confirma nada: o botão confirma. */
export default async function Confirmar({ searchParams }: PageProps<"/confirmar">) {
  const { token_hash, tipo } = await searchParams;
  const link = confirmacaoDeLink.safeParse({ token_hash, tipo });
  if (!link.success) {
    return (
      <TituloDaConta
        titulo="Esse link não funciona"
        subtitulo="Ele pode ter sido cortado no caminho. Abra de novo pelo botão do e-mail."
      />
    );
  }
  return <FormularioConfirmar tokenHash={link.data.token_hash} tipo={link.data.tipo} />;
}
