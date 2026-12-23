import { redirect } from "next/navigation";
import { avisoDeEntrar, erroDoGoogle } from "@/esquemas/conta";
import { MENSAGEM_DO_ERRO_DO_GOOGLE } from "@/servidor/acoes/mensagens-de-conta";
import { usuarioDaSessao } from "@/servidor/sessao";
import { AVISO_AO_ENTRAR } from "./avisos";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata = { title: "Entrar" };

/**
 * `?erro=` vem da entrada com o Google (src/servidor/entrada-com-google.ts); `?aviso=`, de quem
 * acabou de apagar a conta (src/app/conta/ExcluirConta.tsx), saiu para entrar de novo antes de
 * apagar (entrarDeNovo, em src/servidor/acoes/minha-conta.ts) ou teve a sessão encerrada sem sair
 * (ENTRAR_COM_SESSAO_ACABADA e irParaEntrar; no meio do Salvar da tela Férias, o aviso diz o que
 * não entrou).
 */
export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  if (await usuarioDaSessao()) redirect("/");
  const parametros = await searchParams;
  const erro = erroDoGoogle.safeParse(parametros.erro);
  const aviso = avisoDeEntrar.safeParse(parametros.aviso);
  return (
    <FormularioEntrar
      erroDoGoogle={erro.success ? MENSAGEM_DO_ERRO_DO_GOOGLE[erro.data] : undefined}
      aviso={aviso.success ? AVISO_AO_ENTRAR[aviso.data] : undefined}
    />
  );
}
