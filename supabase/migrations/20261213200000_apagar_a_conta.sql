-- Apagar a conta (LGPD), decidido pelo Lucas em 13/12/2026: a própria pessoa apaga a conta pela
-- página Perfil e conta, depois de digitar o e-mail. Apagar o usuário do Supabase Auth leva junto,
-- pelas chaves estrangeiras (on delete cascade), o perfil, as viagens, as atividades, os turnos
-- ocupados e as sessões. No registro de acesso, as linhas ficam, mas sem o dono (on delete set null).
--
-- Por que security definer, a única função do app que passa por cima das permissões: o Supabase
-- não deixa ninguém apagar o próprio usuário pela API, e a alternativa seria a chave secreta, que
-- nunca vai para o app nem para a Vercel. Para isso não abrir uma porta:
-- - apaga só auth.uid(), a pessoa da sessão: a função não recebe nenhum argumento;
-- - sem sessão, recusa (42501);
-- - só authenticated executa; anon e public não;
-- - search_path vazio e nomes completos, sem EXECUTE, como as outras funções.
-- Quem chama no app é a ação apagarConta (src/servidor/acoes/minha-conta.ts), que antes confere
-- origem, sessão, limite de pedidos e o e-mail digitado.

create function public.apagar_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  quem uuid := (select auth.uid());
begin
  if quem is null then
    raise exception 'Precisa entrar na conta para apagá-la.' using errcode = '42501';
  end if;
  delete from auth.users where id = quem;
end;
$$;

revoke execute on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;

-- O registro de acesso ganha o evento da conta apagada, gravado antes de apagar.
alter table public.registro_acesso drop constraint registro_acesso_evento_check;
alter table public.registro_acesso add constraint registro_acesso_evento_check check (
  evento in (
    'login_ok', 'login_falhou', 'cadastro', 'recuperacao', 'senha_trocada', 'saida', 'limite_excedido', 'conta_apagada'
  )
);
