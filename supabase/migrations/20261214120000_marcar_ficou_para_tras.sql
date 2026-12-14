-- "Ficou para trás" numa gravação só (revisão da etapa 2, 14/12/2026).
--
-- Ao abrir o plano, o navegador marca como "Ficou para trás" o que ficou planejado num dia que já
-- acabou (às 4h do dia seguinte, no fuso da viagem: src/dominio/ficou-para-tras.ts). Antes, era uma
-- gravação da atividade inteira para cada uma, uma depois da outra: depois de uns dias sem abrir, a
-- tela demorava segundos para abrir, passava do limite de gravações, e um aparelho com a tela velha
-- desfazia o que a pessoa tinha mudado em outro (um título novo, uma atividade marcada como feita).
--
-- Esta função muda só o estado, e só das que ainda estão planejadas: uma que a pessoa já marcou
-- como feita (ou apagou) em outro aparelho fica como está. Uma id que não existe ou é de outra
-- pessoa é ignorada, sem erro: devolve só as que mudaram, e o navegador troca essas na tela.
--
-- Mesmas regras de segurança das outras: security invoker (a RLS vale), search_path vazio, sem
-- EXECUTE, só para quem entrou.

create function public.marcar_ficou_para_tras(ids uuid[])
returns setof public.atividade
language sql
set search_path = ''
as $$
  update public.atividade
  set estado = 'ficou_para_tras'
  where id = any (ids)
    and estado = 'planejada'
    and data is not null
    and apagado_em is null
    and viagem_id in (select id from public.viagem where dono_id = (select auth.uid()))
  returning *;
$$;

revoke execute on function public.marcar_ficou_para_tras(uuid[]) from public, anon;
grant execute on function public.marcar_ficou_para_tras(uuid[]) to authenticated;
