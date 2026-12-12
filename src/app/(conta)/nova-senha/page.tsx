import { usuarioDaSessao } from "@/servidor/sessao";
import { LinkParaPedirOutro } from "../confirmar/FormularioConfirmar";
import { TituloDaConta } from "../pecas";
import { FormularioNovaSenha } from "./FormularioNovaSenha";

export const metadata = { title: "Nova senha" };

/** Só se chega aqui pelo link de "Esqueci minha senha", que abre a sessão. Sem ela, o link venceu. */
export default async function NovaSenha() {
  if (await usuarioDaSessao()) return <FormularioNovaSenha />;
  return (
    <>
      <TituloDaConta titulo="Esse link venceu" subtitulo="Os links valem por 1 hora e só uma vez. Peça outro." />
      <LinkParaPedirOutro tipo="senha" />
    </>
  );
}
