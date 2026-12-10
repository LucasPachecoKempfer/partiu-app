-- Teto da viagem igual ao do app (src/dominio/periodo.ts), decidido pelo Lucas em 10/12/2026:
-- no máximo 366 dias contando a ida e a volta, ou seja, data_fim - data_inicio <= 365.
-- A migração inicial aceitava 367 (<= 366). Também confere a faixa de anos que o app aceita.

do $$
declare
  nome_da_regra text;
begin
  -- A regra antiga não tem nome próprio; acha pelo texto dela.
  select conname into nome_da_regra
  from pg_constraint
  where conrelid = 'public.viagem'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%data_fim - data_inicio%';

  if nome_da_regra is not null then
    execute format('alter table public.viagem drop constraint %I', nome_da_regra);
  end if;
end $$;

alter table public.viagem
  add constraint viagem_no_maximo_366_dias check (data_fim - data_inicio <= 365),
  add constraint viagem_anos_aceitos check (
    data_inicio >= date '2000-01-01' and data_fim <= date '2100-12-31'
  );
