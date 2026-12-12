import { redirect } from "next/navigation";
import { usuarioDaSessao } from "@/servidor/sessao";
import { FormularioCriarConta } from "./FormularioCriarConta";

export const metadata = { title: "Criar conta" };

export default async function CriarConta() {
  if (await usuarioDaSessao()) redirect("/");
  return <FormularioCriarConta />;
}
