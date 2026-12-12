-- Os gostos da viagem passam a ser guardados pela chave ("comer_bem"), e não pelo rótulo da tela
-- ("Comer bem"): assim um rótulo pode mudar sem deixar viagens salvas com um gosto desconhecido.
-- A lista é a de GOSTOS em src/dominio/tipos.ts, que o Zod também confere. Gosto novo entra
-- numa migração nova, acrescentando a chave aqui.
-- Ninguém grava viagem no Supabase antes da etapa 2, então não há rótulos antigos para converter.

alter table public.viagem
  add constraint viagem_gostos_conhecidos check (
    gostos <@ array['praia', 'trilha', 'museus', 'comer_bem', 'vida_noturna', 'compras', 'parques']::text[]
  );
