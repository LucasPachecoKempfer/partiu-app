-- Partiu: esquema inicial (modelo de dados v1).
-- MVP: viagem, atividade, turno_bloqueado. Etapa 2: perfil, registro_acesso.
-- Senha, sessão e tokens de redefinição ficam no esquema auth do Supabase (bcrypt com sal).
-- Toda tabela tem Row Level Security: a pessoa só enxerga e altera o que é dela.

-- ---------------------------------------------------------------------------
-- Valores fixos
-- ---------------------------------------------------------------------------
create type public.turno as enum ('manha', 'tarde', 'noite');
create type public.categoria as enum ('ar_livre', 'cultura', 'comida_festa', 'descanso');
create type public.duracao as enum ('rapidinho', 'turno_todo', 'dia_todo');
create type public.estado_atividade as enum ('planejada', 'feita', 'ficou_para_tras', 'descartada');
create type public.quem_vai as enum ('so_eu', 'casal', 'familia', 'amigos');
create type public.prioridade as enum ('alta', 'normal');
create type public.origem_atividade as enum ('manual', 'sugestao', 'rascunho');

-- Atualiza atualizado_em em toda alteração.
create function public.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfil (etapa 2): mesmo id de auth.users. Nada de senha aqui.
-- ---------------------------------------------------------------------------
create table public.perfil (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text check (char_length(nome) <= 80),
  tamanho_texto smallint not null default 100 check (tamanho_texto in (100, 115, 130)),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger perfil_atualizado_em before update on public.perfil
  for each row execute function public.tocar_atualizado_em();

-- Cria o perfil quando o Supabase Auth cria o usuário.
create function public.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfil (id, nome)
  values (new.id, left(new.raw_user_meta_data ->> 'nome', 80));
  return new;
end;
$$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------------------
-- Viagem
-- ---------------------------------------------------------------------------
create table public.viagem (
  id uuid primary key, -- gerado no aparelho
  dono_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destino_id uuid, -- catálogo de destinos entra na etapa 4
  nome_destino text not null check (char_length(nome_destino) between 1 and 120),
  fuso text not null default 'America/Sao_Paulo' check (char_length(fuso) <= 64),
  data_inicio date not null,
  data_fim date not null,
  quem_vai public.quem_vai,
  ritmo smallint not null default 2 check (ritmo between 1 and 3),
  gostos text[] not null default '{}' check (cardinality(gostos) <= 20),
  ativa boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (data_fim >= data_inicio),
  check (data_fim - data_inicio <= 366)
);

-- Uma viagem ativa por pessoa.
create unique index viagem_uma_ativa_por_dono on public.viagem (dono_id) where ativa;
create index viagem_dono on public.viagem (dono_id);

create trigger viagem_atualizado_em before update on public.viagem
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Turno bloqueado ("Algum turno já ocupado?")
-- ---------------------------------------------------------------------------
create table public.turno_bloqueado (
  id uuid primary key,
  viagem_id uuid not null references public.viagem (id) on delete cascade,
  data date not null,
  turno public.turno not null,
  motivo text check (char_length(motivo) <= 200),
  unique (viagem_id, data, turno)
);

-- ---------------------------------------------------------------------------
-- Atividade
-- ---------------------------------------------------------------------------
create table public.atividade (
  id uuid primary key,
  viagem_id uuid not null references public.viagem (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 120),
  data date, -- vazio = "Se der tempo"
  turno public.turno,
  turno_preferido public.turno,
  duracao public.duracao not null,
  horario time,
  local text check (char_length(local) <= 200),
  nota text check (char_length(nota) <= 1000),
  categoria public.categoria,
  prioridade public.prioridade not null default 'normal',
  ao_ar_livre boolean not null default false,
  data_fixa boolean not null default false,
  serie_id uuid,
  preco text check (char_length(preco) <= 60),
  ordem integer not null default 0 check (ordem between 0 and 10000),
  estado public.estado_atividade not null default 'planejada',
  feita_em timestamptz,
  origem public.origem_atividade not null default 'manual',
  sugestao_id uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  apagado_em timestamptz,
  check (not (duracao = 'dia_todo' and turno is not null)),
  check (data is not null or turno is null)
);

create index atividade_viagem_data on public.atividade (viagem_id, data);

create trigger atividade_atualizado_em before update on public.atividade
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Registro de acesso (etapa 2): só o servidor grava, ninguém lê pelo app.
-- ---------------------------------------------------------------------------
create table public.registro_acesso (
  id bigint generated always as identity primary key,
  usuario_id uuid references auth.users (id) on delete set null,
  evento text not null check (evento in ('login_ok', 'login_falhou', 'cadastro', 'recuperacao', 'saida', 'limite_excedido')),
  ip inet,
  agente text check (char_length(agente) <= 300),
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Permissões e Row Level Security
-- ---------------------------------------------------------------------------
alter table public.perfil enable row level security;
alter table public.viagem enable row level security;
alter table public.turno_bloqueado enable row level security;
alter table public.atividade enable row level security;
alter table public.registro_acesso enable row level security;

-- Quem não entrou não acessa nada. O modo sem conta guarda tudo no navegador.
revoke all on public.perfil, public.viagem, public.turno_bloqueado, public.atividade, public.registro_acesso from anon;
-- registro_acesso: sem política para authenticated = nenhum acesso pelo app.
revoke all on public.registro_acesso from authenticated;

-- Perfil: cada um lê e altera o seu. Criação só pelo gatilho.
create policy "perfil: dono lê" on public.perfil
  for select to authenticated using (id = (select auth.uid()));
create policy "perfil: dono altera" on public.perfil
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Viagem: dono_id = auth.uid() em tudo. O with check impede passar a viagem para outra pessoa.
create policy "viagem: dono lê" on public.viagem
  for select to authenticated using (dono_id = (select auth.uid()));
create policy "viagem: dono cria" on public.viagem
  for insert to authenticated with check (dono_id = (select auth.uid()));
create policy "viagem: dono altera" on public.viagem
  for update to authenticated using (dono_id = (select auth.uid())) with check (dono_id = (select auth.uid()));
create policy "viagem: dono apaga" on public.viagem
  for delete to authenticated using (dono_id = (select auth.uid()));

-- Atividade e turno bloqueado: o dono é conferido pela viagem.
create function public.eh_dono_da_viagem(alvo uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.viagem v where v.id = alvo and v.dono_id = (select auth.uid())
  );
$$;

revoke execute on function public.eh_dono_da_viagem(uuid) from public, anon;

create policy "atividade: dono lê" on public.atividade
  for select to authenticated using (public.eh_dono_da_viagem(viagem_id));
create policy "atividade: dono cria" on public.atividade
  for insert to authenticated with check (public.eh_dono_da_viagem(viagem_id));
create policy "atividade: dono altera" on public.atividade
  for update to authenticated using (public.eh_dono_da_viagem(viagem_id)) with check (public.eh_dono_da_viagem(viagem_id));
create policy "atividade: dono apaga" on public.atividade
  for delete to authenticated using (public.eh_dono_da_viagem(viagem_id));

create policy "turno_bloqueado: dono lê" on public.turno_bloqueado
  for select to authenticated using (public.eh_dono_da_viagem(viagem_id));
create policy "turno_bloqueado: dono cria" on public.turno_bloqueado
  for insert to authenticated with check (public.eh_dono_da_viagem(viagem_id));
create policy "turno_bloqueado: dono altera" on public.turno_bloqueado
  for update to authenticated using (public.eh_dono_da_viagem(viagem_id)) with check (public.eh_dono_da_viagem(viagem_id));
create policy "turno_bloqueado: dono apaga" on public.turno_bloqueado
  for delete to authenticated using (public.eh_dono_da_viagem(viagem_id));
