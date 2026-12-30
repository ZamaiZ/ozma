-- Catálogo de exercícios: um só para o app, escrito pelo admin e lido por toda conta membro.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_member() and exists (select 1 from public.admins a where a.user_id = auth.uid())
$$;

-- Comparação de nomes: sem caixa, sem acento e com um espaço só.
create function public.catalog_name_key(name text) returns text
language sql immutable set search_path = '' as $$
  select lower(translate(regexp_replace(name, '\s+', ' ', 'g'), 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC'))
$$;

-- Tabelas -----------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80 and name = btrim(name)),
  -- reps: carga e repetições; time: tempo, com distância opcional
  measure text not null check (measure in ('reps', 'time')),
  active boolean not null default true,
  revision integer not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index exercises_name on public.exercises (public.catalog_name_key(name));

-- A lista de músculos é a mesma de src/shared/lib/muscles.ts.
create table public.exercise_muscles (
  exercise_id uuid not null references public.exercises on delete cascade,
  muscle text not null check (muscle in (
    'latissimo', 'redondo_maior', 'trapezio_sup', 'trapezio_med', 'trapezio_inf', 'romboide_maior', 'romboide_menor', 'eretores',
    'delt_ant', 'delt_lat', 'delt_post', 'manguito',
    'peito_clav', 'peito_esternal', 'peito_costal', 'peitoral_menor', 'serratil',
    'biceps_longa', 'biceps_curta', 'braquial',
    'triceps_longa', 'triceps_lateral', 'triceps_medial', 'anconeo',
    'braquiorradial', 'flexores_punho', 'extensores_punho', 'pronadores_supinadores',
    'reto_abdominal', 'obliquos', 'transverso',
    'quadriceps', 'posteriores', 'gluteo_max', 'gluteo_med', 'gluteo_min', 'adutores', 'panturrilhas', 'tibial_anterior', 'flexores_quadril',
    'quadrado_lombar', 'cervical')),
  role text not null check (role in ('principal', 'auxiliar')),
  primary key (exercise_id, muscle)
);

create table public.catalog_media (
  exercise_id uuid primary key references public.exercises on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  path text not null unique,
  thumb_path text not null unique,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm')),
  bytes bigint not null check (bytes > 0),
  check ((kind = 'image') = (mime like 'image/%')),
  check (bytes <= case kind when 'image' then 10485760 else 52428800 end)
);

-- Sem chave para o exercício: o histórico fica depois da exclusão.
create table public.catalog_history (
  id bigint generated always as identity primary key,
  exercise_id uuid not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users on delete set null,
  action text not null check (action in ('create', 'update', 'delete')),
  before jsonb,
  after jsonb
);
create index catalog_history_exercise on public.catalog_history (exercise_id, id);

-- Acesso: ninguém escreve direto; a escrita passa pelas funções abaixo.
do $$
declare t text;
begin
  foreach t in array array['exercises', 'exercise_muscles', 'catalog_media', 'catalog_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
  end loop;
end $$;

create policy exercises_read on public.exercises for select to authenticated
  using ((active and (select public.is_member())) or (select public.is_admin()));
-- o filtro de `exercises` já vale dentro destas consultas
create policy exercise_muscles_read on public.exercise_muscles for select to authenticated
  using (exists (select 1 from public.exercises e where e.id = exercise_id));
create policy catalog_media_read on public.catalog_media for select to authenticated
  using (exists (select 1 from public.exercises e where e.id = exercise_id));
create policy catalog_history_read on public.catalog_history for select to authenticated
  using ((select public.is_admin()));

-- Escrita -----------------------------------------------------------------------
-- O exercício no mesmo formato que `catalog_save` recebe; é o que vai para o histórico.
create function public.catalog_snapshot(target uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'measure', e.measure, 'active', e.active, 'revision', e.revision,
    'muscles', coalesce((select jsonb_agg(jsonb_build_object('muscle', m.muscle, 'role', m.role) order by m.role desc, m.muscle)
      from public.exercise_muscles m where m.exercise_id = e.id), '[]'::jsonb),
    'media', (select jsonb_build_object('kind', k.kind, 'path', k.path, 'thumbPath', k.thumb_path, 'mime', k.mime, 'bytes', k.bytes)
      from public.catalog_media k where k.exercise_id = e.id))
  from public.exercises e where e.id = target
$$;

-- Só o aviso, sem dados: quem recebe busca de novo, já filtrado pela RLS.
create function public.catalog_notify() returns void
language sql security definer set search_path = '' as $$
  select realtime.send('{}'::jsonb, 'changed', 'catalog', true)
$$;

create function public.catalog_save(items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  target uuid;
  expected integer;
  previous jsonb;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 25 then
    raise exception 'catalog_batch';
  end if;

  for item in select value from jsonb_array_elements(items) loop
    target := (item ->> 'id')::uuid;
    expected := (item ->> 'revision')::integer;
    previous := public.catalog_snapshot(target);
    if expected is null then
      -- id que já existe: alguém salvou antes; não cria por cima
      if previous is not null then raise exception 'catalog_stale'; end if;
      insert into public.exercises (id, name, measure, active)
      values (target, item ->> 'name', item ->> 'measure', (item ->> 'active')::boolean);
    else
      update public.exercises set name = item ->> 'name', measure = item ->> 'measure', active = (item ->> 'active')::boolean,
        revision = revision + 1, updated_at = now()
      where id = target and revision = expected;
      if not found then raise exception 'catalog_stale'; end if;
    end if;

    delete from public.exercise_muscles where exercise_id = target;
    insert into public.exercise_muscles (exercise_id, muscle, role)
    select target, m ->> 'muscle', m ->> 'role' from jsonb_array_elements(item -> 'muscles') m;
    if item ->> 'measure' = 'reps' and not exists (select 1 from public.exercise_muscles where exercise_id = target and role = 'principal') then
      raise exception 'catalog_principal';
    end if;

    delete from public.catalog_media where exercise_id = target;
    if jsonb_typeof(item -> 'media') = 'object' then
      insert into public.catalog_media (exercise_id, kind, path, thumb_path, mime, bytes)
      values (target, item -> 'media' ->> 'kind', item -> 'media' ->> 'path', item -> 'media' ->> 'thumbPath',
        item -> 'media' ->> 'mime', (item -> 'media' ->> 'bytes')::bigint);
    end if;

    insert into public.catalog_history (exercise_id, changed_by, action, before, after)
    values (target, auth.uid(), case when expected is null then 'create' else 'update' end, previous, public.catalog_snapshot(target));
  end loop;
  perform public.catalog_notify();
end $$;

create function public.catalog_delete(exercise uuid, expected integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  previous jsonb;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  previous := public.catalog_snapshot(exercise);
  delete from public.exercises e where e.id = exercise and e.revision = expected;
  if not found then raise exception 'catalog_stale'; end if;
  insert into public.catalog_history (exercise_id, changed_by, action, before) values (exercise, auth.uid(), 'delete', previous);
  perform public.catalog_notify();
end $$;

-- Arquivos ------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog', 'catalog', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;

create policy catalog_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'catalog' and (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.catalog_media m where m.path = storage.objects.name or m.thumb_path = storage.objects.name))
  ));
create policy catalog_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog' and (select public.is_admin()));
create policy catalog_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'catalog' and (select public.is_admin()))
  with check (bucket_id = 'catalog' and (select public.is_admin()));
create policy catalog_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'catalog' and (select public.is_admin()));

-- Arquivos sem exercício há mais de um dia (envio abandonado, mídia trocada ou exercício excluído).
create function public.catalog_orphans() returns setof text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'catalog' and o.created_at < now() - interval '1 day'
      and not exists (select 1 from public.catalog_media m where m.path = o.name or m.thumb_path = o.name);
end $$;

-- Tempo real ------------------------------------------------------------------------
create policy catalog_receives on realtime.messages for select to authenticated
  using (realtime.topic() = 'catalog' and (select public.is_member()));

-- Permissões das funções -------------------------------------------------------------
revoke all on function public.catalog_name_key(text), public.catalog_snapshot(uuid), public.catalog_notify() from public, anon, authenticated;
revoke all on function public.is_admin(), public.catalog_save(jsonb), public.catalog_delete(uuid, integer), public.catalog_orphans() from public, anon, authenticated;
grant execute on function public.is_admin(), public.catalog_save(jsonb), public.catalog_delete(uuid, integer), public.catalog_orphans() to authenticated;
