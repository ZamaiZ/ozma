-- Sai "A reduzir": os itens, os registros de uso e o que só existia por causa deles.
-- ATENÇÃO: apaga dados e não tem volta. Quem quiser guardar o histórico exporta antes, em Conta.

drop table public.urge_events;
delete from public.items where kind = 'reduce';

drop trigger items_guard_kind on public.items;
drop function public.items_guard_kind();

-- A regra dos três essenciais olhava o tipo do item.
create or replace function public.essential_periods_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- uma gravação por conta de cada vez: duas juntas passariam pela contagem
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text, 0));

  if new.valid_until is not null and new.valid_until <= new.valid_from then
    return new;
  end if;

  -- A contagem só sobe onde algum período começa: basta olhar esses dias.
  if exists (
    select 1
    from (
      select new.valid_from as day
      union
      select e.valid_from from public.essential_periods e
      where e.owner_id = new.owner_id and e.id <> new.id
        and e.valid_from > new.valid_from
        and (new.valid_until is null or e.valid_from < new.valid_until)
    ) as starts
    where (
      select count(*) from public.essential_periods e
      where e.owner_id = new.owner_id and e.id <> new.id
        and e.valid_from <= starts.day
        and (e.valid_until is null or e.valid_until > starts.day)
    ) >= 3
  ) then
    raise exception 'essentials_limit';
  end if;

  return new;
end $$;

alter table public.items drop column kind cascade, drop column nickname cascade;
alter table public.items alter column block set not null;

create or replace function public.account_wipe() returns void
language sql security invoker set search_path = '' as $$
  delete from public.water_logs where owner_id = auth.uid();
  delete from public.sleep_logs where owner_id = auth.uid();
  delete from public.items where owner_id = auth.uid();
  delete from public.settings where owner_id = auth.uid();
$$;
