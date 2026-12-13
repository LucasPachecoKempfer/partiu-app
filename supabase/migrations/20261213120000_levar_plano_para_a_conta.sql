-- Leva o plano sem conta (do navegador) para a conta, no primeiro login (etapa 2).
-- Quem chama é src/servidor/acoes/migracao.ts. Regras em docs/modelo-de-dados.md, "migração do
-- plano sem conta para a conta".
--
-- Cada viagem sobe com as mesmas ids, pelas mesmas funções das gravações de todo dia
-- (20261213000000_gravacoes_do_plano.sql), então valem as mesmas regras e as mesmas conferências
-- de dono. Tudo numa transação só: se uma atividade falhar, nada do plano entra na conta, e o
-- navegador guarda a cópia para tentar de novo. Mandar de novo não duplica nada (as ids já existem
-- e são da pessoa, então viram atualização).
--
-- A viagem que sobe só nasce ativa se a conta não tem outra ativa (regra de salvar_viagem); se tem,
-- o navegador pergunta qual a pessoa quer ver.
--
-- Mesmas regras de segurança das outras funções: security invoker, search_path vazio, sem EXECUTE,
-- só para quem entrou.

create function public.migrar_plano(viagens jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
begin
  for item in select valor from jsonb_array_elements(viagens) as lista (valor) loop
    -- Os turnos ocupados da conta para esta viagem passam a ser os do navegador.
    perform public.salvar_viagem(item -> 'viagem', coalesce(item -> 'bloqueios', '[]'::jsonb));
    perform public.salvar_atividades(coalesce(item -> 'atividades', '[]'::jsonb));
  end loop;
end;
$$;

revoke execute on function public.migrar_plano(jsonb) from public, anon;
grant execute on function public.migrar_plano(jsonb) to authenticated;
