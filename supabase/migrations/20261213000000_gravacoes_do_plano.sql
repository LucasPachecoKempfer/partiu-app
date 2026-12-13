-- Gravações do plano com conta (etapa 2). Quem chama é src/servidor/plano/repositorio-no-banco.ts.
-- Cada função roda numa transação só: grava tudo ou nada, com as mesmas regras do repositório do
-- navegador (src/repositorio/local/repositorio-local.ts). Os mesmos testes valem para os dois
-- (testes/apoio/contrato-do-repositorio.ts).
--
-- Segurança destas funções:
-- - security invoker (o padrão): rodam como a pessoa que chamou, e a RLS confere o dono de cada
--   linha. Além disso, toda consulta de viagem filtra dono_id = auth.uid(), para um erro numa
--   política não abrir o plano de outra pessoa.
-- - search_path vazio e nomes completos (public.viagem): ninguém troca uma tabela por outra.
-- - Nenhum SQL montado com texto (sem EXECUTE): os valores chegam como parâmetros e nunca viram
--   comando, então não existe injeção de SQL. Teste em testes/seguranca/injecao-sql.test.ts.
-- - Só quem entrou chama (sem execute para anon).
-- - As funções de apoio ficam no esquema interno, que a API do Supabase não publica.

create schema interno;
grant usage on schema interno to authenticated;

-- ---------------------------------------------------------------------------
-- Apoio (esquema interno)
-- ---------------------------------------------------------------------------

-- A viagem, se for da pessoa que chamou. A de outra pessoa dá o mesmo erro da que não existe.
create function interno.viagem_da_pessoa(id_da_viagem uuid)
returns public.viagem
language plpgsql
stable
set search_path = ''
as $$
declare
  encontrada public.viagem;
begin
  select * into encontrada
  from public.viagem
  where id = id_da_viagem and dono_id = (select auth.uid());

  if not found then
    raise exception 'Viagem não encontrada.' using errcode = 'P0002';
  end if;
  return encontrada;
end;
$$;

create function interno.dentro_da_viagem(alvo public.viagem, dia date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select dia between alvo.data_inicio and alvo.data_fim;
$$;

create function interno.exigir_data_na_viagem(alvo public.viagem, dia date)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not interno.dentro_da_viagem(alvo, dia) then
    raise exception 'A data precisa estar dentro da viagem.';
  end if;
end;
$$;

-- As datas da viagem mudaram:
-- - cópias de "Repetir todo dia" que ficaram fora saem do plano, como na lixeira: são a mesma
--   atividade repetida, e o Se der tempo ficaria cheio de itens iguais;
-- - as outras atividades de fora vão para "Se der tempo";
-- - turnos ocupados de fora somem.
create function interno.ajustar_plano_as_datas(viagem_atualizada public.viagem)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.atividade
  set apagado_em = now()
  where viagem_id = viagem_atualizada.id
    and serie_id is not null
    and apagado_em is null
    and data is not null
    and not interno.dentro_da_viagem(viagem_atualizada, data);

  -- Sem data e sem turno. O turno vira o preferido (se ainda não havia um), para o aviso de turno
  -- livre sugerir o mesmo turno. "Ficou para trás" volta a planejada: fora das datas, não existe
  -- mais um dia que tenha passado.
  update public.atividade
  set data = null,
      turno = null,
      turno_preferido = coalesce(turno_preferido, turno),
      estado = case when estado = 'ficou_para_tras' then 'planejada' else estado end
  where viagem_id = viagem_atualizada.id
    and serie_id is null
    and data is not null
    and not interno.dentro_da_viagem(viagem_atualizada, data);

  delete from public.turno_bloqueado
  where viagem_id = viagem_atualizada.id
    and not interno.dentro_da_viagem(viagem_atualizada, data);
end;
$$;

-- Os turnos ocupados da viagem passam a ser a lista: um por dia e turno, e fica o primeiro da lista.
-- Confere tudo antes de apagar qualquer coisa: um turno inválido derruba a gravação inteira.
create function interno.substituir_turnos_bloqueados(alvo public.viagem, bloqueios jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  conferido public.turno_bloqueado;
begin
  for conferido in select * from jsonb_populate_recordset(null::public.turno_bloqueado, bloqueios) loop
    if conferido.viagem_id is distinct from alvo.id then
      raise exception 'Turno ocupado de outra viagem.';
    end if;
    perform interno.exigir_data_na_viagem(alvo, conferido.data);
  end loop;

  -- Apaga todos antes de gravar: o mesmo dia e turno pode voltar com outro id, e a tabela não
  -- aceita dois bloqueios iguais.
  delete from public.turno_bloqueado where viagem_id = alvo.id;

  insert into public.turno_bloqueado (id, viagem_id, data, turno, motivo)
  select distinct on (bloqueio.data, bloqueio.turno)
    bloqueio.id, bloqueio.viagem_id, bloqueio.data, bloqueio.turno, bloqueio.motivo
  from jsonb_array_elements(bloqueios) with ordinality as lista (valor, posicao)
  cross join lateral jsonb_populate_record(null::public.turno_bloqueado, lista.valor) as bloqueio
  order by bloqueio.data, bloqueio.turno, lista.posicao;
end;
$$;

-- Confere e grava uma atividade, dentro da transação de quem chamou.
create function interno.gravar_atividade(dados public.atividade)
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
    prioridade, ao_ar_livre, data_fixa, serie_id, preco, ordem, estado, feita_em
  )
  values (
    dados.id, dados.viagem_id, dados.titulo, dados.data, dados.turno, dados.turno_preferido,
    dados.duracao, dados.horario, dados.local, dados.nota, dados.categoria, dados.prioridade,
    dados.ao_ar_livre, dados.data_fixa, dados.serie_id, dados.preco, dados.ordem, dados.estado,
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

-- ---------------------------------------------------------------------------
-- O que o servidor chama (esquema public)
-- ---------------------------------------------------------------------------

-- Cria ou atualiza a viagem. Uma viagem nova nasce ativa se a pessoa não tem outra ativa.
-- bloqueios: sem a lista, os turnos ocupados ficam como estão; com ela (até vazia), passam a ser ela.
create function public.salvar_viagem(entrada jsonb, bloqueios jsonb default null)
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
    insert into public.viagem (id, nome_destino, fuso, data_inicio, data_fim, quem_vai, ritmo, gostos, ativa)
    values (
      dados.id, dados.nome_destino, dados.fuso, dados.data_inicio, dados.data_fim, dados.quem_vai,
      dados.ritmo, dados.gostos,
      not exists (select 1 from public.viagem where dono_id = (select auth.uid()) and ativa)
    )
    returning * into salva;
  else
    update public.viagem
    set nome_destino = dados.nome_destino,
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

-- Ativa esta viagem e desativa as outras da pessoa (uma ativa por vez).
create function public.ativar_viagem(id_da_viagem uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform interno.viagem_da_pessoa(id_da_viagem);

  update public.viagem
  set ativa = false
  where dono_id = (select auth.uid()) and ativa and id <> id_da_viagem;

  update public.viagem
  set ativa = true
  where dono_id = (select auth.uid()) and id = id_da_viagem and not ativa;
end;
$$;

-- Cria ou atualiza várias atividades (as cópias de "Repetir todo dia"), na ordem da lista.
create function public.salvar_atividades(atividades jsonb)
returns setof public.atividade
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  salva public.atividade;
begin
  for item in select valor from jsonb_array_elements(atividades) as lista (valor) loop
    salva := interno.gravar_atividade(jsonb_populate_record(null::public.atividade, item));
    return next salva;
  end loop;
end;
$$;

-- Apagar marca apagado_em, para o Desfazer funcionar; desfazer limpa.
create function public.marcar_atividades_apagadas(ids uuid[], apagada boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  ids_distintos uuid[] := array(select distinct unnest(ids));
  encontradas integer;
begin
  select count(*) into encontradas
  from public.atividade
  where id = any (ids_distintos)
    and viagem_id in (select id from public.viagem where dono_id = (select auth.uid()));

  -- Uma id que não existe, ou que é de outra pessoa, derruba a lista inteira.
  if encontradas <> cardinality(ids_distintos) then
    raise exception 'Atividade não encontrada.' using errcode = 'P0002';
  end if;

  -- Apagar de novo uma que já estava apagada mantém a data de antes.
  update public.atividade
  set apagado_em = case when apagada then coalesce(apagado_em, now()) end
  where id = any (ids_distintos);
end;
$$;

-- Bloquear de novo um turno que já está bloqueado só troca o motivo.
create function public.bloquear_turno(entrada jsonb)
returns public.turno_bloqueado
language plpgsql
set search_path = ''
as $$
declare
  dados public.turno_bloqueado := jsonb_populate_record(null::public.turno_bloqueado, entrada);
  salvo public.turno_bloqueado;
begin
  perform interno.exigir_data_na_viagem(interno.viagem_da_pessoa(dados.viagem_id), dados.data);

  insert into public.turno_bloqueado (id, viagem_id, data, turno, motivo)
  values (dados.id, dados.viagem_id, dados.data, dados.turno, dados.motivo)
  on conflict (viagem_id, data, turno) do update set motivo = excluded.motivo
  returning * into salvo;

  return salvo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Quem pode chamar
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema interno from public;
grant execute on all functions in schema interno to authenticated;

revoke execute on function
  public.salvar_viagem(jsonb, jsonb),
  public.ativar_viagem(uuid),
  public.salvar_atividades(jsonb),
  public.marcar_atividades_apagadas(uuid[], boolean),
  public.bloquear_turno(jsonb)
from public, anon;

grant execute on function
  public.salvar_viagem(jsonb, jsonb),
  public.ativar_viagem(uuid),
  public.salvar_atividades(jsonb),
  public.marcar_atividades_apagadas(uuid[], boolean),
  public.bloquear_turno(jsonb)
to authenticated;
