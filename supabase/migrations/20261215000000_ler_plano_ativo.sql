-- O plano ativo numa ida só ao banco (revisão da etapa 2, 15/12/2026).
--
-- Abrir o Início, o Cronograma ou as Férias lia a viagem ativa e depois, com a id dela, as
-- atividades e os turnos ocupados: duas idas em série do servidor ao banco, mais as páginas de
-- 1.000 linhas de uma viagem longa. Esta função devolve tudo de uma vez, num JSON só, nas mesmas
-- colunas e na mesma ordem de antes (src/servidor/plano/linhas.ts e repositorio-no-banco.ts).
-- Por ser um valor só, e não linhas, o teto de 1.000 linhas do PostgREST não corta nada.
--
-- com_atividades = false é para a tela Férias, que só mostra a viagem e os turnos ocupados.
--
-- Mesmas regras de segurança das outras: security invoker (a RLS vale, e a consulta da viagem
-- ainda filtra o dono), search_path vazio, sem EXECUTE, só para quem entrou.

create function public.ler_plano_ativo(com_atividades boolean default true)
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- Não se chama "ativa": a viagem tem uma coluna com esse nome, e to_jsonb(ativa) pegaria a coluna.
  with viagem_ativa as (
    select id, nome_destino, fuso, data_inicio, data_fim, quem_vai, ritmo, gostos, ativa, criado_em, atualizado_em
    from public.viagem
    where dono_id = (select auth.uid()) and ativa
  )
  select jsonb_build_object(
    'viagem', to_jsonb(viagem_ativa),
    'atividades', case when com_atividades then coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', atividade.id, 'viagem_id', atividade.viagem_id, 'titulo', atividade.titulo,
          'data', atividade.data, 'turno', atividade.turno, 'turno_preferido', atividade.turno_preferido,
          'duracao', atividade.duracao, 'horario', atividade.horario, 'local', atividade.local,
          'nota', atividade.nota, 'categoria', atividade.categoria, 'prioridade', atividade.prioridade,
          'ao_ar_livre', atividade.ao_ar_livre, 'data_fixa', atividade.data_fixa,
          'serie_id', atividade.serie_id, 'preco', atividade.preco, 'ordem', atividade.ordem,
          'estado', atividade.estado, 'feita_em', atividade.feita_em, 'criado_em', atividade.criado_em,
          'atualizado_em', atividade.atualizado_em, 'apagado_em', atividade.apagado_em
        )
        -- As cópias de "Repetir todo dia" entram no mesmo instante: a id desempata.
        order by atividade.criado_em, atividade.id
      )
      from public.atividade
      where atividade.viagem_id = viagem_ativa.id and atividade.apagado_em is null
    ), '[]'::jsonb) end,
    'bloqueados', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', bloqueio.id, 'viagem_id', bloqueio.viagem_id, 'data', bloqueio.data,
          'turno', bloqueio.turno, 'motivo', bloqueio.motivo
        )
        order by bloqueio.data, bloqueio.turno
      )
      from public.turno_bloqueado as bloqueio
      where bloqueio.viagem_id = viagem_ativa.id
    ), '[]'::jsonb)
  )
  from viagem_ativa;
$$;

revoke execute on function public.ler_plano_ativo(boolean) from public, anon;
grant execute on function public.ler_plano_ativo(boolean) to authenticated;
