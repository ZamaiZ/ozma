-- Refeições: o cardápio de cada conta e o que ela marcou em cada dia.

create table public.meal_menus (
  owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
  version integer not null check (version >= 1),
  menu jsonb not null check (jsonb_typeof(menu) = 'object'),
  updated_at timestamptz not null default now()
);

-- Nome e valores são copiados no registro: mudar o cardápio depois não muda o passado.
create table public.meal_logs (
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  local_date date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'snack', 'dinner')),
  source text not null check (source in ('menu', 'quick', 'off')),
  choice jsonb,
  name text not null check (char_length(name) between 1 and 60),
  kcal integer check (kcal between 0 and 5000),
  protein_g numeric(5, 1) check (protein_g between 0 and 500),
  carb_g numeric(5, 1) check (carb_g between 0 and 1000),
  fat_g numeric(5, 1) check (fat_g between 0 and 500),
  -- vazia enquanto a refeição só foi trocada
  eaten_at timestamptz,
  primary key (owner_id, local_date, slot)
);

-- Acesso: cada conta membro vê e grava só o que é dela.
do $$
declare t text;
begin
  foreach t in array array['meal_menus', 'meal_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid()) and (select public.is_member())) with check (owner_id = (select auth.uid()) and (select public.is_member()))', t || '_owner', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.notify_owner()', t || '_notify', t);
  end loop;
end $$;

create or replace function public.account_wipe() returns void
language sql security invoker set search_path = '' as $$
  delete from public.meal_logs where owner_id = auth.uid();
  delete from public.meal_menus where owner_id = auth.uid();
  delete from public.water_logs where owner_id = auth.uid();
  delete from public.sleep_logs where owner_id = auth.uid();
  delete from public.items where owner_id = auth.uid();
  delete from public.settings where owner_id = auth.uid();
$$;
