-- Registro de acesso (decidido pelo Lucas em 13/12/2026): entradas, falhas, cadastros, pedidos de
-- nova senha, trocas de senha, saídas e limites de pedidos estourados, para investigar um ataque
-- (muitas falhas de um mesmo IP, por exemplo).
--
-- Quem grava é o servidor do Partiu (src/servidor/seguranca/registro-de-acesso.ts), com a chave
-- publicável e a sessão da pessoa, sem a chave secreta, que nunca vai para o app. Por isso:
-- - anon e authenticated só inserem, e só as colunas do evento: id e criado_em são do banco;
-- - quem não entrou grava sem dono; quem entrou grava só com o próprio id;
-- - ninguém lê, altera nem apaga pelo app. A consulta é no painel do Supabase.
-- Quem tiver a chave publicável consegue gravar linhas falsas, mas não lê nenhuma: risco aceito.
--
-- LGPD: o registro guarda o IP e o navegador, nada do plano, e é apagado depois de 90 dias.

alter table public.registro_acesso drop constraint registro_acesso_evento_check;
alter table public.registro_acesso add constraint registro_acesso_evento_check check (
  evento in ('login_ok', 'login_falhou', 'cadastro', 'recuperacao', 'senha_trocada', 'saida', 'limite_excedido')
);

grant insert (usuario_id, evento, ip, agente) on public.registro_acesso to anon, authenticated;

create policy "registro_acesso: quem não entrou grava sem dono" on public.registro_acesso
  for insert to anon with check (usuario_id is null);
create policy "registro_acesso: quem entrou grava o seu" on public.registro_acesso
  for insert to authenticated with check (usuario_id = (select auth.uid()));

-- A limpeza diária procura pela data.
create index registro_acesso_criado_em on public.registro_acesso (criado_em);

-- Todo dia às 4h30 (UTC), apaga o que passou de 90 dias.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'apagar-registro-de-acesso-antigo',
  '30 4 * * *',
  $limpeza$ delete from public.registro_acesso where criado_em < now() - interval '90 days' $limpeza$
);
