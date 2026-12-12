import { redirect } from "next/navigation";
import { usuarioDaSessao } from "@/servidor/sessao";
import { FormularioEntrar } from "./FormularioEntrar";

export const metadata = { title: "Entrar" };

export default async function Entrar() {
  if (await usuarioDaSessao()) redirect("/");
  return <FormularioEntrar />;
}
