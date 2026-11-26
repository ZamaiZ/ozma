create table public.workouts (
  id uuid primary key not null default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workouts_name_check
    check (char_length(btrim(name)) between 1 and 80)
);

create index workouts_owner_updated on public.workouts (owner_id, updated_at desc);

create table public.workout_exercises (
  id uuid primary key not null default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null check (position > 0),
  constraint workout_exercises_position_key unique (workout_id, position),
  constraint workout_exercises_unique_exercise unique (workout_id, exercise_id)
);

create index workout_exercises_exercise on public.workout_exercises (exercise_id);

create table public.workout_prescription_blocks (
  id uuid primary key not null default gen_random_uuid(),
  workout_exercise_id uuid not null references public.workout_exercises (id) on delete cascade,
  position integer not null check (position > 0),
  kind text not null check (kind in ('warmup', 'execution', 'working')),
  set_count integer not null check (set_count > 0),
  reps_min integer not null check (reps_min > 0),
  reps_max integer not null check (reps_max >= reps_min),
  rir_target smallint check (rir_target in (0, 1, 2)),
  constraint workout_prescription_blocks_position_key
    unique (workout_exercise_id, position)
);

alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_prescription_blocks enable row level security;

revoke all on public.workouts, public.workout_exercises,
  public.workout_prescription_blocks from public, anon, authenticated;
grant select, delete on public.workouts to authenticated;
grant select on public.workout_exercises, public.workout_prescription_blocks
  to authenticated;

create policy workouts_select_owner on public.workouts
  for select to authenticated using (owner_id = (select auth.uid()));

create policy workouts_delete_owner on public.workouts
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy workout_exercises_select_owner on public.workout_exercises
  for select to authenticated using (
    exists (
      select from public.workouts w
      where w.id = workout_id and w.owner_id = (select auth.uid())
    )
  );

create policy workout_prescription_blocks_select_owner
  on public.workout_prescription_blocks
  for select to authenticated using (
    exists (
      select from public.workout_exercises we
      join public.workouts w on w.id = we.workout_id
      where we.id = workout_exercise_id and w.owner_id = (select auth.uid())
    )
  );

create or replace view catalog_private.records as
select 'group'::text as entity,g.id,g.name,g.is_active,g.revision,
  null::uuid as group_id,null::text as group_name,null::boolean as group_active,
  (select count(*) from public.exercises e where e.muscle_group_id=g.id) exercise_count,
  null::uuid as media_id,null::text as media_name,null::bigint as media_size,
  null::text as mime_type,false as has_poster,
  not exists(select from public.exercises e where e.muscle_group_id=g.id)
    and not exists(select from public.exercise_snapshots s where s.muscle_group_id=g.id) can_delete,
  null::text as media_kind
from public.muscle_groups g
union all
select 'exercise',e.id,e.name,e.is_active,e.revision,g.id,g.name,g.is_active,
  null::bigint,m.id,m.name,m.size,m.mime_type,m.poster_path is not null,
  not exists(select from public.exercise_snapshots s where s.exercise_id=e.id)
    and not exists(select from public.workout_exercises we where we.exercise_id=e.id),
  m.media_kind
from public.exercises e
join public.muscle_groups g on g.id=e.muscle_group_id
left join public.catalog_media m on m.id=e.media_id;

create or replace function public.catalog_can_read_media(object_path text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select
    (
      public.is_platform_admin()
      and exists (
        select from public.catalog_media m
        where (m.path = object_path or m.poster_path = object_path)
          and (
            exists(select from public.exercises e where e.media_id = m.id)
            or exists(select from public.exercise_snapshots s where s.media_id = m.id)
          )
      )
    )
    or (
      auth.uid() is not null
      and (
        exists (
          select from public.catalog_media m
          join public.exercises e on e.media_id = m.id
          join public.muscle_groups g on g.id = e.muscle_group_id
          where (m.path = object_path or m.poster_path = object_path)
            and e.is_active and g.is_active
        )
        or exists (
          select from public.catalog_media m
          join public.exercises e on e.media_id = m.id
          join public.workout_exercises we on we.exercise_id = e.id
          join public.workouts w on w.id = we.workout_id
          where (m.path = object_path or m.poster_path = object_path)
            and w.owner_id = auth.uid()
        )
      )
    );
$$;

create function public.workout_catalog_read()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;

  select jsonb_build_object(
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name)
        order by lower(g.name), g.id)
      from public.muscle_groups g
      where g.is_active
    ), '[]'::jsonb),
    'exercises', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'muscleGroupId', g.id,
        'muscleGroupName', g.name,
        'media', case when m.id is null then null else jsonb_build_object(
          'id', m.id,
          'kind', m.media_kind,
          'hasThumbnail', m.poster_path is not null or m.media_kind = 'image'
        ) end
      ) order by lower(g.name), lower(e.name), e.id)
      from public.exercises e
      join public.muscle_groups g on g.id = e.muscle_group_id
      left join public.catalog_media m on m.id = e.media_id
      where e.is_active and g.is_active
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

create function public.workout_library_read()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;

  select coalesce(jsonb_agg(to_jsonb(library_row)
    order by library_row."updatedAt" desc, library_row.id), '[]'::jsonb)
  into result
  from (
    select
      w.id,
      w.name,
      w.created_at as "createdAt",
      w.updated_at as "updatedAt",
      count(distinct we.id) as "exerciseCount",
      count(b.id) as "blockCount"
    from public.workouts w
    left join public.workout_exercises we on we.workout_id = w.id
    left join public.workout_prescription_blocks b on b.workout_exercise_id = we.id
    where w.owner_id = auth.uid()
    group by w.id
  ) library_row;

  return result;
end;
$$;

create function public.workout_detail_read(p_workout_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;

  select jsonb_build_object(
    'id', w.id,
    'name', w.name,
    'createdAt', w.created_at,
    'updatedAt', w.updated_at,
    'exercises', coalesce((
      select jsonb_agg(jsonb_build_object(
        'exerciseId', e.id,
        'position', we.position,
        'exercise', jsonb_build_object(
          'id', e.id,
          'name', e.name,
          'muscleGroupId', g.id,
          'muscleGroupName', g.name,
          'isActive', e.is_active and g.is_active,
          'media', case when m.id is null then null else jsonb_build_object(
            'id', m.id,
            'kind', m.media_kind,
            'hasThumbnail', m.poster_path is not null or m.media_kind = 'image'
          ) end
        ),
        'blocks', coalesce((
          select jsonb_agg(jsonb_build_object(
            'kind', b.kind,
            'setCount', b.set_count,
            'repsMin', b.reps_min,
            'repsMax', b.reps_max,
            'rirTarget', b.rir_target
          ) order by b.position)
          from public.workout_prescription_blocks b
          where b.workout_exercise_id = we.id
        ), '[]'::jsonb)
      ) order by we.position)
      from public.workout_exercises we
      join public.exercises e on e.id = we.exercise_id
      join public.muscle_groups g on g.id = e.muscle_group_id
      left join public.catalog_media m on m.id = e.media_id
      where we.workout_id = w.id
    ), '[]'::jsonb)
  ) into result
  from public.workouts w
  where w.id = p_workout_id and w.owner_id = auth.uid();

  if result is null then
    perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
  end if;

  return result;
end;
$$;

create function public.workout_media_path(p_media_id uuid, p_poster boolean default false)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare result text;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;

  select case
    when p_poster then coalesce(m.poster_path, case when m.media_kind = 'image' then m.path end)
    else m.path
  end into result
  from public.catalog_media m
  where m.id = p_media_id
    and (
      exists (
        select from public.exercises e
        join public.muscle_groups g on g.id = e.muscle_group_id
        where e.media_id = m.id and e.is_active and g.is_active
      )
      or exists (
        select from public.exercises e
        join public.workout_exercises we on we.exercise_id = e.id
        join public.workouts w on w.id = we.workout_id
        where e.media_id = m.id and w.owner_id = auth.uid()
      )
    );

  if result is null then
    raise exception using errcode = 'P0002', message = 'Mídia não encontrada.';
  end if;

  return result;
end;
$$;

create function public.workout_save(p_payload jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  caller_id uuid := auth.uid();
  saved_workout_id uuid;
  requested_id uuid;
  workout_name text;
  exercise_data jsonb;
  block_data jsonb;
  exercise_id uuid;
  workout_exercise_id uuid;
  exercise_position integer;
  block_position integer;
  block_kind text;
  set_count integer;
  reps_min integer;
  reps_max integer;
  rir_text text;
  rir_value smallint;
  is_active boolean;
begin
  if caller_id is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then
    perform catalog_private.fail('Dados do treino inválidos.');
  end if;

  if jsonb_typeof(p_payload->'name') is distinct from 'string' then
    perform catalog_private.fail('Informe o nome do treino.', null, 'name');
  end if;
  workout_name := btrim(p_payload->>'name');
  if workout_name is null or char_length(workout_name) not between 1 and 80 then
    perform catalog_private.fail('Use um nome de até 80 caracteres.', null, 'name');
  end if;

  if jsonb_typeof(p_payload->'exercises') is distinct from 'array' then
    perform catalog_private.fail('Adicione ao menos um exercício.', null, 'exercises');
  end if;
  if jsonb_array_length(p_payload->'exercises') < 1 then
    perform catalog_private.fail('Adicione ao menos um exercício.', null, 'exercises');
  end if;
  if jsonb_array_length(p_payload->'exercises') > 100 then
    perform catalog_private.fail('O treino excede o limite de exercícios.', null, 'exercises');
  end if;

  if nullif(p_payload->>'id', '') is not null then
    if (p_payload->>'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
    end if;
    requested_id := (p_payload->>'id')::uuid;
    update public.workouts
      set name = workout_name, updated_at = now()
      where id = requested_id and owner_id = caller_id
      returning id into saved_workout_id;

    if saved_workout_id is null then
      perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
    end if;

    delete from public.workout_exercises we where we.workout_id = saved_workout_id;
  else
    insert into public.workouts (owner_id, name)
      values (caller_id, workout_name)
      returning id into saved_workout_id;
  end if;

  for exercise_data, exercise_position in
    select value, ordinality::integer
    from jsonb_array_elements(p_payload->'exercises') with ordinality
  loop
    if jsonb_typeof(exercise_data) is distinct from 'object' then
      perform catalog_private.fail('Exercício inválido.', null, 'exerciseId');
    end if;
    if jsonb_typeof(exercise_data->'blocks') is distinct from 'array' then
      perform catalog_private.fail('Cada exercício precisa de um bloco de prescrição.', null, 'blocks');
    end if;
    if jsonb_array_length(exercise_data->'blocks') < 1 then
      perform catalog_private.fail('Cada exercício precisa de um bloco de prescrição.', null, 'blocks');
    end if;
    if jsonb_array_length(exercise_data->'blocks') > 20 then
      perform catalog_private.fail('Cada exercício pode ter até 20 blocos.', null, 'blocks');
    end if;

    if coalesce(exercise_data->>'exerciseId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform catalog_private.fail('Exercício inválido.', null, 'exerciseId');
    end if;
    exercise_id := (exercise_data->>'exerciseId')::uuid;
    select e.is_active and g.is_active into is_active
    from public.exercises e
    join public.muscle_groups g on g.id = e.muscle_group_id
    where e.id = exercise_id
    for share of e, g;

    if is_active is distinct from true then
      perform catalog_private.fail('Substitua ou remova os exercícios inativos antes de salvar.', null, 'exerciseId', 'inactive');
    end if;

    insert into public.workout_exercises (workout_id, exercise_id, position)
      values (saved_workout_id, exercise_id, exercise_position)
      returning id into workout_exercise_id;

    for block_data, block_position in
      select value, ordinality::integer
      from jsonb_array_elements(exercise_data->'blocks') with ordinality
    loop
      if jsonb_typeof(block_data) is distinct from 'object' then
        perform catalog_private.fail('Bloco de prescrição inválido.', null, 'blocks');
      end if;

      block_kind := block_data->>'kind';
      if block_kind is null or block_kind not in ('warmup', 'execution', 'working') then
        perform catalog_private.fail('Escolha o tipo de cada bloco.', null, 'kind');
      end if;

      if jsonb_typeof(block_data->'setCount') is distinct from 'number'
        or jsonb_typeof(block_data->'repsMin') is distinct from 'number'
        or jsonb_typeof(block_data->'repsMax') is distinct from 'number' then
        perform catalog_private.fail('Informe séries e faixa de repetições.', null, 'repetitions');
      end if;

      if coalesce(block_data->>'setCount', '') !~ '^[0-9]{1,3}$'
        or coalesce(block_data->>'repsMin', '') !~ '^[0-9]{1,4}$'
        or coalesce(block_data->>'repsMax', '') !~ '^[0-9]{1,4}$' then
        perform catalog_private.fail('Informe números inteiros para séries e repetições.', null, 'repetitions');
      end if;

      set_count := (block_data->>'setCount')::integer;
      reps_min := (block_data->>'repsMin')::integer;
      reps_max := (block_data->>'repsMax')::integer;
      if set_count not between 1 and 100
        or reps_min not between 1 and 1000
        or reps_max not between reps_min and 1000 then
        perform catalog_private.fail('Confira a quantidade de séries e a faixa de repetições.', null, 'repetitions');
      end if;

      rir_text := block_data->>'rirTarget';
      if block_data ? 'rirTarget'
        and jsonb_typeof(block_data->'rirTarget') not in ('null', 'number') then
        perform catalog_private.fail('O RIR deve ser falha, 1 ou 2 repetições em reserva.', null, 'rirTarget');
      end if;
      if rir_text is null then
        rir_value := null;
      elsif rir_text in ('0', '1', '2') then
        rir_value := rir_text::smallint;
      else
        perform catalog_private.fail('O RIR deve ser falha, 1 ou 2 repetições em reserva.', null, 'rirTarget');
      end if;

      insert into public.workout_prescription_blocks (
        workout_exercise_id, position, kind, set_count, reps_min, reps_max, rir_target
      ) values (
        workout_exercise_id, block_position, block_kind, set_count, reps_min, reps_max, rir_value
      );
    end loop;
  end loop;

  return saved_workout_id;
end;
$$;

revoke all on function public.workout_catalog_read() from public, anon, authenticated;
revoke all on function public.workout_library_read() from public, anon, authenticated;
revoke all on function public.workout_detail_read(uuid) from public, anon, authenticated;
revoke all on function public.workout_media_path(uuid, boolean) from public, anon, authenticated;
revoke all on function public.workout_save(jsonb) from public, anon, authenticated;
grant execute on function public.workout_catalog_read() to authenticated;
grant execute on function public.workout_library_read() to authenticated;
grant execute on function public.workout_detail_read(uuid) to authenticated;
grant execute on function public.workout_media_path(uuid, boolean) to authenticated;
grant execute on function public.workout_save(jsonb) to authenticated;

notify pgrst, 'reload schema';
