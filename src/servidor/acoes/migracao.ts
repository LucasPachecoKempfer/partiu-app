"use server";

import { planoDoNavegador } from "@/esquemas/plano-do-navegador";
import type { Viagem } from "@/repositorio/tipos";
import { migrarPlanoNoBanco } from "../plano/migrar-plano";
import { criarRepositorioNoBanco } from "../plano/repositorio-no-banco";
import { acaoProtegida } from "./protegida";

export type PlanoLevado = {
  /**
   * A viagem que já estava ativa na conta antes do plano subir, se não for uma das que subiram.
   * Com ela, o navegador pergunta qual a pessoa quer ver; sem ela, a viagem que subiu já é a ativa.
   */
  viagemAtivaDaConta: Viagem | null;
};

/**
 * Leva o plano sem conta para a conta, no primeiro login (src/repositorio/migracao/levar-plano.ts),
 * uma parte de cada vez. Passa por acaoProtegida como qualquer gravação, com o limite "migracao".
 * A posse não é conferida antes porque as viagens são novas para a conta: uma id que já é de
 * outra pessoa bate na chave primária, e o plano inteiro fica de fora.
 */
export const levarPlanoParaConta = acaoProtegida(
  planoDoNavegador,
  "migracao",
  async (viagens, { supabase, usuarioId }): Promise<PlanoLevado> => {
    const ativaAntes = await criarRepositorioNoBanco(supabase, usuarioId).viagemAtiva();
    await migrarPlanoNoBanco(supabase, viagens);

    const levadas = new Set(viagens.map(({ viagem }) => viagem.id));
    return { viagemAtivaDaConta: ativaAntes && !levadas.has(ativaAntes.id) ? ativaAntes : null };
  },
);
