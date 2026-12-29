-- Base: quem entra, o perfil e o aviso em tempo real.

-- Quem tem acesso -------------------------------------------------------------
-- A primeira conta confirmada é a administradora. As outras entram pela lista.
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
create unique index admins_single on public.admins ((true));

create table public.allowed_emails (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- Só funções e o painel mexem nelas: RLS sem política e sem permissão.
alter table public.admins enable row level security;
alter table public.allowed_emails enable row level security;
revoke all on public.admins, public.allowed_emails from anon, authenticated;

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and (exists (select 1 from public.admins a where a.user_id = u.id)
        or exists (select 1 from public.allowed_emails e where e.email = lower(u.email)))
  )
$$;

create function public.signup_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.admins)
$$;

create function public.claim_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger claim_admin after insert or update of email_confirmed_at on auth.users
  for each row execute function public.claim_admin();

create function public.guard_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins) then return new; end if;
  if tg_op = 'UPDATE' and exists (select 1 from public.admins a where a.user_id = new.id) then return new; end if;
  if not exists (select 1 from public.allowed_emails e where e.email = lower(coalesce(new.email, ''))) then
    raise exception 'signup_not_allowed';
  end if;
  return new;
end $$;
create trigger guard_signup before insert or update of email on auth.users
  for each row execute function public.guard_signup();

-- Perfil ----------------------------------------------------------------------
create table public.settings (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  birth_date date check (birth_date >= date '1900-01-01'),
  height_cm smallint check (height_cm between 100 and 250),
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;
-- O padrão do Supabase daria até TRUNCATE, que não passa pela RLS.
revoke all on public.settings from anon, authenticated;
grant select, insert, update, delete on public.settings to authenticated;

create policy settings_owner on public.settings for all to authenticated
  using (owner_id = (select auth.uid()) and (select public.is_member()))
  with check (owner_id = (select auth.uid()) and (select public.is_member()));

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

create function public.account_wipe() returns void
language sql security invoker set search_path = '' as $$
  delete from public.settings where owner_id = auth.uid()
$$;

-- Tempo real ------------------------------------------------------------------
-- Cada mudança vira um broadcast no canal privado do dono.
-- Vai só o aviso, sem a linha: a mensagem fica guardada em realtime.messages e não pode levar dado pessoal.
create function public.notify_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('table', tg_table_name, 'op', tg_op), tg_op, 'user:' || coalesce(new.owner_id, old.owner_id)::text, true);
  return null;
end $$;
create trigger settings_notify after insert or update or delete on public.settings
  for each row execute function public.notify_owner();

create policy owner_receives on realtime.messages for select to authenticated
  using (realtime.topic() = 'user:' || (select auth.uid())::text and (select public.is_member()));

-- Permissões das funções -------------------------------------------------------
revoke all on function public.claim_admin(), public.guard_signup(), public.touch_updated_at(), public.notify_owner() from public, anon, authenticated;
revoke all on function public.is_member(), public.account_wipe(), public.signup_open() from public, anon, authenticated;
grant execute on function public.signup_open() to anon, authenticated;
grant execute on function public.is_member(), public.account_wipe() to authenticated;
