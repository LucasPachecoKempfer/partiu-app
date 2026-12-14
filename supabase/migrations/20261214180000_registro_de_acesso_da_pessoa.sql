-- A pessoa lê o próprio registro de acesso (decidido pelo Lucas em 14/12/2026, na revisão da etapa 2).
--
-- "Baixar meus dados" (LGPD) leva tudo o que o Partiu guarda da pessoa, e o registro de acesso
-- guarda o IP e o navegador de cada entrada dela. Até aqui ninguém lia o registro pelo app. Agora
-- quem entrou lê só as próprias linhas, pela RLS, sem mais uma função security definer.
--
-- Continua valendo: anon não lê nada; ninguém altera nem apaga pelo app; as linhas sem dono (de
-- quem não tinha entrado, ou de uma conta apagada) não são de ninguém, então ninguém as lê.
-- O id e o dono ficam de fora do que dá para ler: não dizem nada à pessoa.

grant select (evento, ip, agente, criado_em) on public.registro_acesso to authenticated;

create policy "registro_acesso: quem entrou lê o seu" on public.registro_acesso
  for select to authenticated using (usuario_id = (select auth.uid()));

-- A RLS filtra pelo dono, e a ordem do arquivo é a data com o id. Sem o índice, ler o registro
-- de uma pessoa passaria pela tabela inteira, que guarda 90 dias de todo mundo.
create index registro_acesso_usuario on public.registro_acesso (usuario_id, criado_em);
