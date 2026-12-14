-- A RLS da leitura de atividades e turnos ocupados sem uma função por linha (revisão da etapa 2,
-- 15/12/2026).
--
-- As políticas de leitura chamavam public.eh_dono_da_viagem(viagem_id) para cada linha. Numa
-- viagem de um ano com 3.000 atividades e 1.098 turnos ocupados, isso eram mais de 4.000 chamadas,
-- e a leitura do plano levava 199 ms no banco local, contra 109 ms sem RLS. Com a lista das viagens
-- da pessoa calculada uma vez por consulta (o formato que o Supabase recomenda), levou 111 ms.
--
-- A regra é a mesma: a linha é de uma viagem cujo dono é quem chamou. A consulta à viagem passa
-- ainda pela RLS da própria viagem (dono_id = auth.uid()). As políticas de gravação continuam com
-- eh_dono_da_viagem: as funções do plano gravam uma linha por comando, e ali não há o que ganhar.
-- Os testes de testes/seguranca (rls.test.ts e plano-entre-pessoas.test.ts) valem como antes.

drop policy "atividade: dono lê" on public.atividade;
create policy "atividade: dono lê" on public.atividade
  for select to authenticated
  using (viagem_id in (select viagem.id from public.viagem where viagem.dono_id = (select auth.uid())));

drop policy "turno_bloqueado: dono lê" on public.turno_bloqueado;
create policy "turno_bloqueado: dono lê" on public.turno_bloqueado
  for select to authenticated
  using (viagem_id in (select viagem.id from public.viagem where viagem.dono_id = (select auth.uid())));
