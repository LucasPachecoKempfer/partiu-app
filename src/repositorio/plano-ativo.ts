import type { PlanoAtivo, Repositorio } from "./tipos";

type LeiturasDoPlano = Pick<Repositorio, "viagemAtiva" | "listarAtividades" | "listarBloqueados">;

/** O plano ativo montado com as leituras de cada parte, para quem guarda as partes separadas. */
export async function montarPlanoAtivo(repositorio: LeiturasDoPlano): Promise<PlanoAtivo | null> {
  const viagem = await repositorio.viagemAtiva();
  if (!viagem) return null;

  const [atividades, bloqueados] = await Promise.all([
    repositorio.listarAtividades(viagem.id),
    repositorio.listarBloqueados(viagem.id),
  ]);
  return { viagem, atividades, bloqueados };
}
