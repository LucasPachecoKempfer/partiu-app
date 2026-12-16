-- De onde veio a atividade (etapa 3, docs/plano-etapa-3.md): as colunas origem e sugestao_id
-- existem desde o esquema inicial, mas nada as gravava nem lia. O rascunho das férias passa a
-- gravar origem 'rascunho' e o id do programa do catálogo em sugestao_id.
--
-- As duas valem só na criação: editar uma atividade que veio do rascunho não a torna manual.
-- Por isso entram no insert e ficam fora do "on conflict do update".

comment on column public.atividade.sugestao_id is
  'Id do programa do catálogo (src/catalogo) de onde a atividade veio. Sem chave estrangeira: o catálogo fica em arquivos do repositório.';

-- Igual à versão de 20261213000000_gravacoes_do_plano.sql, mais origem e sugestao_id no insert.
-- A migração do plano (migrar_plano) grava por aqui, então leva os dois campos junto.
create or replace function interno.gravar_atividade(dados public.atividade)
returns public.atividade
language plpgsql
set search_path = ''
as $$
declare
  viagem_da_atividade public.viagem := interno.viagem_da_pessoa(dados.viagem_id);
  viagem_anterior uuid;
  salva public.atividade;
begin
  if dados.data is not null then
    perform interno.exigir_data_na_viagem(viagem_da_atividade, dados.data);
  end if;

  select viagem_id into viagem_anterior from public.atividade where id = dados.id;
  if found and viagem_anterior <> dados.viagem_id then
    raise exception 'Essa atividade é de outra viagem.';
  end if;

  -- Uma id que já existe numa atividade de outra pessoa: a RLS esconde a linha, o insert bate na
  -- chave primária e a gravação inteira falha.
  insert into public.atividade as atual (
    id, viagem_id, titulo, data, turno, turno_preferido, duracao, horario, local, nota, categoria,
    prioridade, ao_ar_livre, data_fixa, serie_id, preco, ordem, estado, origem, sugestao_id, feita_em
  )
  values (
    dados.id, dados.viagem_id, dados.titulo, dados.data, dados.turno, dados.turno_preferido,
    dados.duracao, dados.horario, dados.local, dados.nota, dados.categoria, dados.prioridade,
    dados.ao_ar_livre, dados.data_fixa, dados.serie_id, dados.preco, dados.ordem, dados.estado,
    -- Sem origem no pedido (o app antigo, ou o plano do navegador de antes), vale manual. O
    -- default da coluna não serve: o insert manda null explícito.
    coalesce(dados.origem, 'manual'), dados.sugestao_id,
    case when dados.estado = 'feita' then now() end
  )
  on conflict (id) do update set
    titulo = excluded.titulo,
    data = excluded.data,
    turno = excluded.turno,
    turno_preferido = excluded.turno_preferido,
    duracao = excluded.duracao,
    horario = excluded.horario,
    local = excluded.local,
    nota = excluded.nota,
    categoria = excluded.categoria,
    prioridade = excluded.prioridade,
    ao_ar_livre = excluded.ao_ar_livre,
    data_fixa = excluded.data_fixa,
    serie_id = excluded.serie_id,
    preco = excluded.preco,
    ordem = excluded.ordem,
    estado = excluded.estado,
    -- Marcar como feita grava o momento; editar depois não muda; desmarcar limpa.
    feita_em = case
      when excluded.estado <> 'feita' then null
      when atual.estado = 'feita' then coalesce(atual.feita_em, now())
      else now()
    end
  returning * into salva;

  return salva;
end;
$$;

-- Igual à versão de 20261216000000_destino_da_viagem.sql, mais origem e sugestao_id na atividade.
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
          'estado', atividade.estado, 'origem', atividade.origem, 'sugestao_id', atividade.sugestao_id,
          'feita_em', atividade.feita_em, 'criado_em', atividade.criado_em,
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
