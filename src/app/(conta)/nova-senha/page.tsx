import { usuarioDaSessao } from "@/servidor/sessao";
import { LinkParaPedirOutro } from "../confirmar/FormularioConfirmar";
import { AvisoDeCookiesBloqueados, TituloDaConta } from "../pecas";
import { FormularioNovaSenha } from "./FormularioNovaSenha";

export const metadata = { title: "Nova senha" };

/**
 * Só se chega aqui pelo link de "Esqueci minha senha", que abre a sessão. Sem ela, o link venceu,
 * ou os cookies estão bloqueados e a sessão se perdeu: aí o aviso diz o que fazer.
 */
export default async function NovaSenha() {
  if (await usuarioDaSessao()) return <FormularioNovaSenha />;
  return (
    <>
      <TituloDaConta titulo="Esse link venceu" subtitulo="Os links valem por 1 hora e só uma vez. Peça outro." />
      <AvisoDeCookiesBloqueados paraQue="para criar a senha nova" />
      <LinkParaPedirOutro tipo="senha" />
    </>
  );
}
