-- Água e sono: lançamentos, noites e os ajustes de cada um.

alter table public.settings
  add column water_goal_ml integer not null default 4000 check (water_goal_ml between 500 and 10000),
  add column water_bottle_ml integer not null default 1000 check (water_bottle_ml between 200 and 2000),
  add column water_sip_ml integer not null default 100 check (water_sip_ml between 20 and 500),
  add column sleep_time time,
  add column wake_time time;

-- A meta vai junto de cada lançamento: mudar a meta depois não muda os dias já registrados.
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  local_date date not null,
  amount_ml integer not null check (amount_ml between 1 and 5000),
  goal_ml integer not null check (goal_ml between 500 and 10000),
  created_at timestamptz not null default now()
);
create index water_logs_owner_date on public.water_logs (owner_id, local_date);

-- A noite é a data em que se acorda, em São Paulo; vazia enquanto está em aberto.
create table public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  slept_at timestamptz not null,
  woke_at timestamptz,
  night date generated always as ((woke_at at time zone 'America/Sao_Paulo')::date) stored,
  check (woke_at - slept_at between interval '1 minute' and interval '18 hours'),
  unique (owner_id, night)
);
create unique index sleep_logs_open on public.sleep_logs (owner_id) where woke_at is null;

-- Acesso: cada conta membro vê e grava só o que é dela.
do $$
declare t text;
begin
  foreach t in array array['water_logs', 'sleep_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_member())) with check (owner_id = (select auth.uid()) and (select public.is_member()))', t || '_owner', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.notify_owner()', t || '_notify', t);
  end loop;
end $$;

create or replace function public.account_wipe() returns void
language sql security invoker set search_path = '' as $$
  delete from public.water_logs where owner_id = auth.uid();
  delete from public.sleep_logs where owner_id = auth.uid();
  delete from public.urge_events where owner_id = auth.uid();
  delete from public.items where owner_id = auth.uid();
  delete from public.settings where owner_id = auth.uid();
$$;
