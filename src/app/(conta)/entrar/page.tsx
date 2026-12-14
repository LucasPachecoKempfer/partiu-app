import { redirect } from "next/navigation";
import type { z } from "zod";
import { avisoDeEntrar, erroDoGoogle } from "@/esquemas/conta";
import { MENSAGEM_DO_ERRO_DO_GOOGLE } from "@/servidor/acoes/mensagens-de-conta";
import { usuarioDaSessao } from "@/servidor/sessao";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata = { title: "Entrar" };

const MENSAGEM_DO_AVISO: Record<z.infer<typeof avisoDeEntrar>, string> = {
  "conta-apagada": "Sua conta foi apagada, com todas as viagens e atividades.",
  "sessao-acabou": "Sua sessão terminou. Entre de novo para ver o plano da sua conta.",
  "entre-de-novo": "Para apagar a conta, entre de novo. Depois, você volta para Perfil e conta.",
};

/**
 * `?erro=` vem da entrada com o Google (src/servidor/entrada-com-google.ts); `?aviso=`, de quem
 * acabou de apagar a conta (src/app/conta/ExcluirConta.tsx), saiu para entrar de novo antes de
 * apagar (entrarDeNovo, em src/servidor/acoes/minha-conta.ts) ou teve a sessão encerrada sem sair
 * (src/proxy.ts e src/repositorio/remoto/repositorio-remoto.ts).
 */
export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  if (await usuarioDaSessao()) redirect("/");
  const parametros = await searchParams;
  const erro = erroDoGoogle.safeParse(parametros.erro);
  const aviso = avisoDeEntrar.safeParse(parametros.aviso);
  return (
    <FormularioEntrar
      erroDoGoogle={erro.success ? MENSAGEM_DO_ERRO_DO_GOOGLE[erro.data] : undefined}
      aviso={aviso.success ? MENSAGEM_DO_AVISO[aviso.data] : undefined}
    />
  );
}
