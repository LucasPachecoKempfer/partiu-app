-- A viagem ligada ao destino do catálogo (etapa 3, docs/plano-etapa-3.md).
--
-- A coluna destino_id existe desde o esquema inicial, mas nada a gravava. Agora ela guarda o id do
-- destino do catálogo (src/catalogo/, um arquivo por destino) escolhido na tela Destinos, e fica
-- vazia quando o destino foi digitado livre. O catálogo mora em arquivos do repositório, e não numa
-- tabela, então não há chave estrangeira: um id que saiu do catálogo vira, na tela, um destino livre.
--
-- `create or replace` mantém as permissões das versões anteriores (só quem entrou) e as mesmas regras
-- de segurança: security invoker, search_path vazio, sem EXECUTE.

comment on column public.viagem.destino_id is
  'Id do destino do catálogo (src/catalogo/). Vazio quando o destino foi digitado livre.';

-- Igual à versão de 20261213000000_gravacoes_do_plano.sql, mais o destino_id.
create or replace function public.salvar_viagem(entrada jsonb, bloqueios jsonb default null)
returns public.viagem
language plpgsql
set search_path = ''
as $$
declare
  dados public.viagem := jsonb_populate_record(null::public.viagem, entrada);
  anterior public.viagem;
  salva public.viagem;
begin
  select * into anterior
  from public.viagem
  where id = dados.id and dono_id = (select auth.uid());

  if not found then
    -- dono_id vem do padrão da coluna (auth.uid()), nunca da entrada. Uma id que já existe com
    -- outro dono bate na chave primária e derruba a gravação.
    insert into public.viagem (
      id, destino_id, nome_destino, fuso, data_inicio, data_fim, quem_vai, ritmo, gostos, ativa
    )
    values (
      dados.id, dados.destino_id, dados.nome_destino, dados.fuso, dados.data_inicio, dados.data_fim,
      dados.quem_vai, dados.ritmo, dados.gostos,
      not exists (select 1 from public.viagem where dono_id = (select auth.uid()) and ativa)
    )
    returning * into salva;
  else
    update public.viagem
    set destino_id = dados.destino_id,
        nome_destino = dados.nome_destino,
        fuso = dados.fuso,
        data_inicio = dados.data_inicio,
        data_fim = dados.data_fim,
        quem_vai = dados.quem_vai,
        ritmo = dados.ritmo,
        gostos = dados.gostos
    where id = dados.id and dono_id = (select auth.uid())
    returning * into salva;

    if (anterior.data_inicio, anterior.data_fim) is distinct from (salva.data_inicio, salva.data_fim) then
      perform interno.ajustar_plano_as_datas(salva);
    end if;
  end if;

  if bloqueios is not null then
    perform interno.substituir_turnos_bloqueados(salva, bloqueios);
  end if;

  return salva;
end;
$$;

-- Igual à versão de 20261215000000_ler_plano_ativo.sql, mais o destino_id na viagem.
create or replace function public.ler_plano_ativo(com_atividades boolean default true)
returns jsonb
language sql
stable
set search_path = ''
as $$
  -- Não se chama "ativa": a viagem tem uma coluna com esse nome, e to_jsonb(ativa) pegaria a coluna.
  with viagem_ativa as (
    select
      id, destino_id, nome_destino, fuso, data_inicio, data_fim, quem_vai, ritmo, gostos, ativa,
      criado_em, atualizado_em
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
