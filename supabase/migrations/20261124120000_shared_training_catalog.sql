-- Ozma: shared muscle-group/exercise catalog and one Admin assigned on the
-- first confirmed email. The role is stored separately from editable metadata.

create table public.platform_admins (
  singleton boolean primary key not null default true,
  user_id uuid not null unique references auth.users (id) on delete restrict,
  assigned_at timestamptz not null default pg_catalog.now(),
  constraint platform_admins_singleton_true check (singleton is true)
);

comment on table public.platform_admins is
  'Permanent association for the single Ozma platform administrator.';

alter table public.platform_admins enable row level security;

create policy platform_admins_select_own
on public.platform_admins
for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.platform_admins from public, anon, authenticated;
grant select on table public.platform_admins to authenticated;

create function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.platform_admins as platform_admin
    where platform_admin.singleton is true
      and platform_admin.user_id = (select auth.uid())
  );
$function$;

comment on function public.is_platform_admin() is
  'Checks the Admin role for auth.uid(); it accepts no caller-supplied user id.';

create function public.assign_first_confirmed_platform_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return new;
  end if;

  insert into public.platform_admins (singleton, user_id, assigned_at)
  values (true, new.id, new.email_confirmed_at)
  on conflict (singleton) do nothing;

  return new;
end;
$function$;

comment on function public.assign_first_confirmed_platform_admin() is
  'Assigns the singleton Admin slot when an Auth user email first becomes confirmed.';

create trigger auth_user_first_email_confirmation_admin
after insert or update of email_confirmed_at on auth.users
for each row execute function public.assign_first_confirmed_platform_admin();

-- Preserve the same rule for Auth users confirmed before this migration.
-- email_confirmed_at is the assignment order; created_at and id make ties stable.
insert into public.platform_admins (singleton, user_id, assigned_at)
select true, auth_user.id, auth_user.email_confirmed_at
from auth.users as auth_user
where auth_user.email_confirmed_at is not null
order by auth_user.email_confirmed_at, auth_user.created_at, auth_user.id
limit 1
on conflict (singleton) do nothing;

revoke all on function public.is_platform_admin() from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;
revoke all on function public.assign_first_confirmed_platform_admin() from public, anon, authenticated;

create table public.muscle_groups (
  id uuid primary key not null default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint muscle_groups_name_check
    check (pg_catalog.char_length(pg_catalog.btrim(name)) between 2 and 80)
);

create unique index muscle_groups_name_normalized_key
on public.muscle_groups (pg_catalog.lower(pg_catalog.btrim(name)));

create table public.exercises (
  id uuid primary key not null default gen_random_uuid(),
  muscle_group_id uuid not null references public.muscle_groups (id) on delete restrict,
  name text not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint exercises_name_check
    check (pg_catalog.char_length(pg_catalog.btrim(name)) between 2 and 120)
);

create unique index exercises_group_name_normalized_key
on public.exercises (muscle_group_id, pg_catalog.lower(pg_catalog.btrim(name)));

alter table public.muscle_groups enable row level security;
alter table public.exercises enable row level security;

revoke all on table public.muscle_groups from public, anon, authenticated;
revoke all on table public.exercises from public, anon, authenticated;
grant select, insert on table public.muscle_groups to authenticated;
grant select, insert on table public.exercises to authenticated;

create policy muscle_groups_select_authenticated
on public.muscle_groups
for select
to authenticated
using (true);

create policy muscle_groups_insert_admin
on public.muscle_groups
for insert
to authenticated
with check ((select public.is_platform_admin()));

create policy exercises_select_authenticated
on public.exercises
for select
to authenticated
using (true);

create policy exercises_insert_admin
on public.exercises
for insert
to authenticated
with check ((select public.is_platform_admin()));

create function public.broadcast_training_catalog_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  perform realtime.broadcast_changes(
    'catalog:global',
    tg_op,
    tg_op,
    tg_table_name,
    tg_table_schema,
    new,
    old
  );

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$function$;

create trigger muscle_groups_broadcast
after insert or update or delete on public.muscle_groups
for each row execute function public.broadcast_training_catalog_changes();

create trigger exercises_broadcast
after insert or update or delete on public.exercises
for each row execute function public.broadcast_training_catalog_changes();

revoke all on function public.broadcast_training_catalog_changes() from public, anon, authenticated;

create policy training_catalog_receive_broadcast
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = 'catalog:global'
);

notify pgrst, 'reload schema';
