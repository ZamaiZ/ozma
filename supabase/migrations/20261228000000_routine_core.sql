-- Routine core: items, essential periods, check-ins, urge events, day closures and cycles.

create table public.routine_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('do','reduce')),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  nickname text check (char_length(btrim(nickname)) between 1 and 24),
  block text check (block in ('morning','afternoon','night')),
  time_of_day time,
  feature text check (feature in ('focus','training')),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check (kind = 'do' or (block is null and time_of_day is null and feature is null)),
  check (kind = 'reduce' or block is not null),
  check (kind = 'do' or nickname is not null)
);
create index routine_items_owner on public.routine_items (owner_id, position);

-- The kind is fixed: essential periods and urge events depend on it.
create function public.routine_items_guard_kind()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kind <> old.kind then
    raise exception 'routine_item_kind';
  end if;
  return new;
end $$;

create trigger routine_items_guard_kind
  before update of kind on public.routine_items
  for each row execute function public.routine_items_guard_kind();

-- A period is half-open: the item is essential on day D when valid_from <= D < valid_until.
create table public.routine_essentials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null,
  valid_from date not null,
  valid_until date check (valid_until >= valid_from),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete cascade
);
create unique index routine_essentials_open_item
  on public.routine_essentials (item_id) where valid_until is null;
create index routine_essentials_owner on public.routine_essentials (owner_id, valid_from);

-- No day may hold more than three essentials, including through closed periods.
create function public.routine_essentials_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.owner_id::text, 0));

  if not exists (
    select 1 from public.routine_items i
    where i.id = new.item_id and i.owner_id = new.owner_id and i.kind = 'do'
  ) then
    raise exception 'routine_essential_kind';
  end if;

  if new.valid_until is not null and new.valid_until <= new.valid_from then
    return new;
  end if;

  -- The overlap count only rises where some period starts, so those days are enough.
  if exists (
    select 1
    from (
      select new.valid_from as day
      union
      select e.valid_from from public.routine_essentials e
      where e.owner_id = new.owner_id and e.id <> new.id
        and e.valid_from > new.valid_from
        and (new.valid_until is null or e.valid_from < new.valid_until)
    ) as starts
    where (
      select count(*) from public.routine_essentials e
      where e.owner_id = new.owner_id and e.id <> new.id
        and e.valid_from <= starts.day
        and (e.valid_until is null or e.valid_until > starts.day)
    ) >= 3
  ) then
    raise exception 'routine_essentials_limit';
  end if;

  return new;
end $$;

create trigger routine_essentials_guard
  before insert or update on public.routine_essentials
  for each row execute function public.routine_essentials_guard();

create table public.routine_checkins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null,
  local_date date not null,
  minutes integer check (minutes between 1 and 600),
  outcome_tag text check (outcome_tag in ('charge','proposal','application','portfolio','build_only','nothing')),
  created_at timestamptz not null default now(),
  unique (item_id, local_date),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete cascade
);
create index routine_checkins_owner_date on public.routine_checkins (owner_id, local_date);

create table public.urge_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid,
  local_date date not null,
  occurred_at timestamptz not null default now(),
  source text not null check (source in ('log','pause')),
  outcome text not null check (outcome in ('passed','used')),
  trigger_tag text check (trigger_tag in ('message','meetup','alone','boredom','anxiety','tired','other')),
  intensity smallint check (intensity between 1 and 5),
  note text check (char_length(note) <= 500),
  check (source = 'pause' or outcome = 'used'),
  foreign key (item_id, owner_id) references public.routine_items (id, owner_id) on delete set null (item_id)
);
create index urge_events_owner_date on public.urge_events (owner_id, local_date);

create table public.day_closures (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  local_date date not null,
  before_text text check (char_length(before_text) <= 500),
  first_tomorrow text check (char_length(first_tomorrow) <= 140),
  screen_minutes integer check (screen_minutes between 0 and 1440),
  closed_at timestamptz not null default now(),
  primary key (owner_id, local_date)
);

create table public.journey_cycles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_on date not null,
  length_days integer not null default 90 check (length_days between 7 and 366),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, started_on)
);

do $$
declare t text;
begin
  foreach t in array array['routine_items','routine_essentials','routine_checkins','urge_events','day_closures','journey_cycles'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_owner', t);
  end loop;
end $$;

-- Same day rule as the application: the day turns at 04:00 in America/Sao_Paulo.
create function public.routine_trained_on(p_date date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workout_execution_sessions s
    where s.owner_id = (select auth.uid())
      and s.status = 'completed'
      and ((s.ended_at - interval '4 hours') at time zone 'America/Sao_Paulo')::date = p_date
  );
$$;
revoke all on function public.routine_trained_on(date) from public, anon;
grant execute on function public.routine_trained_on(date) to authenticated;
