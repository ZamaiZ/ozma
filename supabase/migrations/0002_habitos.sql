-- Hábitos: itens, essenciais, marcas do dia e registros de uso.

-- 'do' é um hábito a fazer; 'reduce' é algo a reduzir, que as telas mostram pelo apelido.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('do', 'reduce')),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  nickname text check (char_length(btrim(nickname)) between 1 and 24),
  block text check (block in ('morning', 'afternoon', 'night')),
  time_of_day time,
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check (kind = 'do' or (block is null and time_of_day is null)),
  check (kind = 'reduce' or block is not null),
  check (kind = 'do' or nickname is not null)
);
create index items_owner on public.items (owner_id, position);

-- O tipo não muda: essenciais e usos dependem dele.
create function public.items_guard_kind() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind <> old.kind then raise exception 'item_kind'; end if;
  return new;
end $$;
create trigger items_guard_kind before update of kind on public.items
  for each row execute function public.items_guard_kind();

-- Intervalo semiaberto: o item é essencial no dia D quando valid_from <= D < valid_until.
create table public.essential_periods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id uuid not null,
  valid_from date not null,
  valid_until date check (valid_until >= valid_from),
  foreign key (item_id, owner_id) references public.items (id, owner_id) on delete cascade
);
create unique index essential_periods_open_item on public.essential_periods (item_id) where valid_until is null;
create index essential_periods_owner on public.essential_periods (owner_id, valid_from);

-- Nenhum dia pode ter mais de três essenciais, contando os períodos já fechados.
create function public.essential_periods_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- uma gravação por conta de cada vez: duas juntas passariam pela contagem
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text, 0));

  if not exists (select 1 from public.items i where i.id = new.item_id and i.owner_id = new.owner_id and i.kind = 'do') then
    raise exception 'essential_kind';
  end if;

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
create trigger essential_periods_guard before insert or update on public.essential_periods
  for each row execute function public.essential_periods_guard();

create table public.checkins (
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id uuid not null,
  local_date date not null,
  created_at timestamptz not null default now(),
  primary key (item_id, local_date),
  foreign key (item_id, owner_id) references public.items (id, owner_id) on delete cascade
);
create index checkins_owner_date on public.checkins (owner_id, local_date);

create table public.urge_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  item_id uuid,
  local_date date not null,
  occurred_at timestamptz not null default now(),
  trigger_tag text not null check (trigger_tag in ('message', 'meetup', 'alone', 'boredom', 'anxiety', 'tired', 'other')),
  note text check (char_length(note) <= 500),
  foreign key (item_id, owner_id) references public.items (id, owner_id) on delete set null (item_id)
);
create index urge_events_owner_date on public.urge_events (owner_id, local_date);

-- Acesso: cada conta membro vê e grava só o que é dela.
do $$
declare t text;
begin
  foreach t in array array['items', 'essential_periods', 'checkins', 'urge_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_member())) with check (owner_id = (select auth.uid()) and (select public.is_member()))', t || '_owner', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.notify_owner()', t || '_notify', t);
  end loop;
end $$;

-- Apagar os dados leva os hábitos junto (períodos e marcas saem em cascata com o item).
create or replace function public.account_wipe() returns void
language sql security invoker set search_path = '' as $$
  delete from public.urge_events where owner_id = auth.uid();
  delete from public.items where owner_id = auth.uid();
  delete from public.settings where owner_id = auth.uid();
$$;

revoke all on function public.items_guard_kind(), public.essential_periods_guard() from public, anon, authenticated;
