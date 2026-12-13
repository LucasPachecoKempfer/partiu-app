/**
 * O repositório do servidor (o que as ações usam quando a pessoa tem conta) cumpre o mesmo contrato
 * do repositório do navegador, agora contra o Supabase local: funções do Postgres, RLS e gatilhos reais.
 *
 * Roda com `npm run test:seguranca` depois de `npx supabase start`; sem o Supabase, é pulado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe } from "vitest";
import { criarRepositorioNoBanco } from "@/servidor/plano/repositorio-no-banco";
import { contratoDoRepositorio } from "../apoio/contrato-do-repositorio";
import { apagarContas, configurado, criarAdmin, criarPessoa, type PessoaDeTeste } from "./apoio";

describe.skipIf(!configurado)("repositório no banco: o que todo repositório faz", () => {
  let admin: SupabaseClient;
  let pessoa: PessoaDeTeste;

  // Uma pessoa só para a suíte inteira, porque entrar conta no limite do Supabase Auth.
  beforeAll(async () => {
    admin = criarAdmin();
    pessoa = await criarPessoa(admin);
  });

  afterAll(() => apagarContas(admin, [pessoa]));

  contratoDoRepositorio(async () => {
    // Cada teste começa com o plano vazio. Apagar as viagens leva junto as atividades e os turnos
    // ocupados (on delete cascade).
    const { error } = await pessoa.cliente.from("viagem").delete().eq("dono_id", pessoa.id);
    if (error) throw error;
    return criarRepositorioNoBanco(pessoa.cliente, pessoa.id);
  });
});
