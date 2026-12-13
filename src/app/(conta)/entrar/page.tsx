import { redirect } from "next/navigation";
import { erroDoGoogle } from "@/esquemas/conta";
import { MENSAGEM_DO_ERRO_DO_GOOGLE } from "@/servidor/acoes/mensagens-de-conta";
import { usuarioDaSessao } from "@/servidor/sessao";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata = { title: "Entrar" };

/** `?erro=` vem da entrada com o Google (src/servidor/entrada-com-google.ts). */
export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  if (await usuarioDaSessao()) redirect("/");
  const erro = erroDoGoogle.safeParse((await searchParams).erro);
  return <FormularioEntrar erroDoGoogle={erro.success ? MENSAGEM_DO_ERRO_DO_GOOGLE[erro.data] : undefined} />;
}
