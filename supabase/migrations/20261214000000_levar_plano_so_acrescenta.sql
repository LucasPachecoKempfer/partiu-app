-- Levar o plano do navegador para a conta passa a só acrescentar (revisão da etapa 2, 14/12/2026).
--
-- Antes, mandar o plano de novo gravava por cima do que estava na conta. Uma cópia velha que ficou
-- no navegador (a limpeza depois de subir falhou, ou uma aba antiga continuou no modo sem conta)
-- desfazia o que a pessoa tinha mudado na conta: atividades feitas voltavam a planejadas, nomes e
-- datas antigos voltavam. Agora a viagem que já está na conta fica como está, com os turnos
-- ocupados, e a atividade que já está na conta também. Só entra o que a conta ainda não tem.
--
-- Isso também deixa o navegador mandar um plano grande em partes (o servidor aceita no máximo 1 MB
-- por pedido): cada parte repete a viagem só para levar mais atividades dela.
--
-- Uma id que existe com outra pessoa continua barrando o plano inteiro: a RLS esconde a linha, então
-- ela não conta como "já está na conta", e a gravação falha (a viagem na chave primária, a atividade
-- na RLS do "insert ... on conflict do update").
--
-- Mesmas regras de segurança das outras funções: security invoker, search_path vazio, sem EXECUTE.
-- `create or replace` mantém as permissões de 20261213120000_levar_plano_para_a_conta.sql (só quem entrou).

create or replace function public.migrar_plano(viagens jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  dados_da_atividade jsonb;
begin
  for item in select valor from jsonb_array_elements(viagens) as lista (valor) loop
    if not exists (
      select 1
      from public.viagem
      where id = (item -> 'viagem' ->> 'id')::uuid and dono_id = (select auth.uid())
    ) then
      perform public.salvar_viagem(item -> 'viagem', coalesce(item -> 'bloqueios', '[]'::jsonb));
    end if;

    for dados_da_atividade in
      select valor from jsonb_array_elements(coalesce(item -> 'atividades', '[]'::jsonb)) as lista (valor)
    loop
      if not exists (select 1 from public.atividade where id = (dados_da_atividade ->> 'id')::uuid) then
        perform interno.gravar_atividade(jsonb_populate_record(null::public.atividade, dados_da_atividade));
      end if;
    end loop;
  end loop;
end;
$$;
