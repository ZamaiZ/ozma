-- Verificação do limite de 3 essenciais. Rode no SQL Editor depois de aplicar
-- supabase/migrations/20261228000000_routine_core.sql.
--
-- Terminou sem erro: o limite funciona.
-- Deu erro: me envie a mensagem.
--
-- Tudo acontece dentro de uma transação com rollback, então nada fica gravado.
-- As datas são do ano 2000 para não colidir com os seus essenciais de verdade.

begin;

do $$
declare
  uid uuid := (select id from auth.users limit 1);
  ids uuid[] := '{}';
  new_id uuid;
begin
  for i in 1..4 loop
    insert into public.routine_items (owner_id, kind, title, block)
    values (uid, 'do', 'teste ' || i, 'morning')
    returning id into new_id;
    ids := ids || new_id;
  end loop;

  for i in 1..3 loop
    insert into public.routine_essentials (owner_id, item_id, valid_from, valid_until)
    values (uid, ids[i], date '2000-01-01', date '2000-02-01');
  end loop;

  begin
    insert into public.routine_essentials (owner_id, item_id, valid_from, valid_until)
    values (uid, ids[4], date '2000-01-15', date '2000-03-01');
    raise exception 'FALHOU: o banco aceitou um quarto essencial';
  exception when others then
    if sqlerrm <> 'routine_essentials_limit' then
      raise;
    end if;
  end;
end $$;

rollback;
