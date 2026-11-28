create table public.workout_prescription_sets (
  id uuid primary key not null default gen_random_uuid(),
  workout_exercise_id uuid not null references public.workout_exercises(id) on delete cascade,
  position integer not null check (position between 1 and 2000),
  kind text not null check (kind in ('warmup', 'recognition', 'working')),
  reps_min integer not null check (reps_min between 1 and 1000),
  reps_max integer not null check (reps_max between reps_min and 1000),
  rir_target smallint check (rir_target in (0, 1, 2)),
  constraint workout_prescription_sets_position_key unique (workout_exercise_id, position)
);

insert into public.workout_prescription_sets(
  workout_exercise_id, position, kind, reps_min, reps_max, rir_target
)
select b.workout_exercise_id,
  (sum(b.set_count) over (
    partition by b.workout_exercise_id order by b.position
    rows between unbounded preceding and current row
  ) - b.set_count + generated.position)::integer,
  case b.kind when 'execution' then 'recognition' else b.kind end,
  b.reps_min, b.reps_max, b.rir_target
from public.workout_prescription_blocks b
cross join lateral generate_series(1, b.set_count) generated(position);

alter table public.workout_prescription_sets enable row level security;
revoke all on public.workout_prescription_sets from public, anon, authenticated;
grant select on public.workout_prescription_sets to authenticated;
create policy workout_prescription_sets_select_owner on public.workout_prescription_sets
  for select to authenticated using (
    exists (
      select from public.workout_exercises we
      join public.workouts w on w.id = we.workout_id
      where we.id = workout_exercise_id and w.owner_id = (select auth.uid())
    )
  );

alter function public.workout_library_read() rename to workout_library_read_grouped_v1;
alter function public.workout_detail_read(uuid) rename to workout_detail_read_grouped_v1;
alter function public.workout_save(jsonb) rename to workout_save_grouped_v1;
alter function public.workout_execution_json(uuid) rename to workout_execution_json_grouped_v1;
alter function public.workout_execution_command(jsonb) rename to workout_execution_command_grouped_v1;

alter table public.workout_execution_sets
  add column prescription_set_position integer check (prescription_set_position between 1 and 2000);

revoke all on function public.workout_library_read_grouped_v1() from public, anon, authenticated;
revoke all on function public.workout_detail_read_grouped_v1(uuid) from public, anon, authenticated;
revoke all on function public.workout_save_grouped_v1(jsonb) from public, anon, authenticated;
revoke all on function public.workout_execution_json_grouped_v1(uuid) from public, anon, authenticated;
revoke all on function public.workout_execution_command_grouped_v1(jsonb) from public, anon, authenticated;

create function public.workout_snapshot_individualize(p_snapshot jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(p_snapshot) is distinct from 'object' then p_snapshot
    else jsonb_set(p_snapshot, '{exercises}', coalesce((
      select jsonb_agg(
        case when jsonb_typeof(exercise.value->'sets') = 'array' then
          (exercise.value - 'blocks') || jsonb_build_object('sets', coalesce((
            select jsonb_agg(
              case when item.value->>'kind' = 'execution'
                then jsonb_set(item.value, '{kind}', '"recognition"'::jsonb)
                else item.value end
              order by item.position
            )
            from jsonb_array_elements(exercise.value->'sets') with ordinality item(value, position)
          ), '[]'::jsonb))
        else (exercise.value - 'blocks') || jsonb_build_object('sets', coalesce((
          select jsonb_agg(jsonb_build_object(
            'kind', case block.value->>'kind' when 'execution' then 'recognition' else block.value->>'kind' end,
            'repsMin', (block.value->>'repsMin')::integer,
            'repsMax', (block.value->>'repsMax')::integer,
            'rirTarget', coalesce(block.value->'rirTarget', 'null'::jsonb)
          ) order by block.position, generated.position)
          from jsonb_array_elements(coalesce(exercise.value->'blocks', '[]'::jsonb))
            with ordinality block(value, position)
          cross join lateral generate_series(
            1, greatest(0, least(2000, coalesce((block.value->>'setCount')::integer, 0)))
          ) generated(position)
        ), '[]'::jsonb))
        end
        order by exercise.position
      )
      from jsonb_array_elements(coalesce(p_snapshot->'exercises', '[]'::jsonb))
        with ordinality exercise(value, position)
    ), '[]'::jsonb), true)
  end
$$;

create function public.workout_legacy_set_position(
  p_snapshot jsonb, p_exercise_id uuid, p_block_position integer, p_ordinal integer
) returns integer language plpgsql immutable set search_path = '' as $$
declare exercise_row jsonb; target_block jsonb; result integer;
begin
  select item.value into exercise_row
  from jsonb_array_elements(coalesce(p_snapshot->'exercises', '[]'::jsonb)) item(value)
  where item.value->>'exerciseId' = p_exercise_id::text;
  if exercise_row is null or p_block_position is null or p_block_position < 1 then return null; end if;

  if jsonb_typeof(exercise_row->'sets') = 'array' then
    if p_block_position <= jsonb_array_length(exercise_row->'sets') then return p_block_position; end if;
    return null;
  end if;

  select block.value into target_block
  from jsonb_array_elements(coalesce(exercise_row->'blocks', '[]'::jsonb))
    with ordinality block(value, position)
  where block.position = p_block_position;
  if target_block is null then return null; end if;
  select coalesce(sum((block.value->>'setCount')::integer), 0)::integer
    + least(greatest(coalesce(p_ordinal, 1), 1), (target_block->>'setCount')::integer)
  into result
  from jsonb_array_elements(coalesce(exercise_row->'blocks', '[]'::jsonb))
    with ordinality block(value, position)
  where block.position < p_block_position;
  return result;
end;
$$;

create function public.workout_library_read()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(
    (entry.value - 'blockCount') || jsonb_build_object(
      'revision', w.revision,
      'setCount', coalesce((
        select count(*) from public.workout_prescription_sets s
        join public.workout_exercises we on we.id = s.workout_exercise_id
        where we.workout_id = w.id
      ), 0)
    ) order by w.updated_at desc, w.id
  ), '[]'::jsonb) into result
  from jsonb_array_elements(public.workout_library_read_grouped_v1()) entry(value)
  join public.workouts w on w.id = (entry.value->>'id')::uuid
  where w.owner_id = auth.uid();
  return result;
end;
$$;

create function public.workout_detail_read(p_workout_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; current_revision integer;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select w.revision into current_revision from public.workouts w
  where w.id = p_workout_id and w.owner_id = auth.uid();
  if current_revision is null then
    perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
  end if;

  result := public.workout_detail_read_grouped_v1(p_workout_id);
  select jsonb_set(result, '{exercises}', coalesce(jsonb_agg(
    (exercise.value - 'blocks') || jsonb_build_object(
      'exercise', (exercise.value->'exercise') || jsonb_build_object(
        'media', case when media.id is null then null else jsonb_build_object(
          'id', media.id,
          'kind', media.media_kind,
          'mimeType', media.mime_type,
          'thumbnailMimeType', case
            when media.poster_path is null then null
            when media.poster_path like '%.jpg' or media.poster_path like '%.jpeg' then 'image/jpeg'
            when media.poster_path like '%.webm' then 'video/webm'
            else null
          end,
          'hasThumbnail', media.poster_path is not null or media.media_kind = 'image'
        ) end
      ),
      'sets', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', prescribed.kind,
          'repsMin', prescribed.reps_min,
          'repsMax', prescribed.reps_max,
          'rirTarget', prescribed.rir_target
        ) order by prescribed.position)
        from public.workout_prescription_sets prescribed
        join public.workout_exercises we on we.id = prescribed.workout_exercise_id
        where we.workout_id = p_workout_id
          and we.exercise_id = (exercise.value->>'exerciseId')::uuid
      ), '[]'::jsonb),
      'blocks', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', case prescribed.kind when 'recognition' then 'execution' else prescribed.kind end,
          'setCount', 1,
          'repsMin', prescribed.reps_min,
          'repsMax', prescribed.reps_max,
          'rirTarget', prescribed.rir_target
        ) order by prescribed.position)
        from public.workout_prescription_sets prescribed
        join public.workout_exercises we on we.id = prescribed.workout_exercise_id
        where we.workout_id = p_workout_id
          and we.exercise_id = (exercise.value->>'exerciseId')::uuid
      ), '[]'::jsonb)
    ) order by exercise.position
  ), '[]'::jsonb), true) into result
  from jsonb_array_elements(coalesce(result->'exercises', '[]'::jsonb))
    with ordinality exercise(value, position)
  left join public.exercises e on e.id = (exercise.value->>'exerciseId')::uuid
  left join public.catalog_media media on media.id = e.media_id;

  return result || jsonb_build_object('revision', current_revision);
end;
$$;

create or replace function public.workout_catalog_read()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select jsonb_build_object(
    'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name) order by lower(g.name),g.id)
      from public.muscle_groups g where g.is_active),'[]'::jsonb),
    'exercises',coalesce((select jsonb_agg(jsonb_build_object(
      'id',e.id,'name',e.name,'muscleGroupId',g.id,'muscleGroupName',g.name,
      'media',case when m.id is null then null else jsonb_build_object(
        'id',m.id,'kind',m.media_kind,'mimeType',m.mime_type,
        'thumbnailMimeType',case
          when m.poster_path like '%.jpg' or m.poster_path like '%.jpeg' then 'image/jpeg'
          when m.poster_path like '%.webm' then 'video/webm'
          else null
        end,
        'hasThumbnail',m.poster_path is not null or m.media_kind='image'
      ) end
    ) order by lower(g.name),lower(e.name),e.id)
      from public.exercises e join public.muscle_groups g on g.id=e.muscle_group_id
      left join public.catalog_media m on m.id=e.media_id where e.is_active and g.is_active),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create function public.workout_save(p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  normalized_payload jsonb := p_payload;
  exercise_data jsonb;
  set_data jsonb;
  exercise_index integer;
  set_position integer;
  saved_workout_id uuid;
  workout_exercise_id uuid;
  kind_value text;
  reps_min integer;
  reps_max integer;
  rir_value smallint;
  rir_text text;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or jsonb_typeof(p_payload->'exercises') is distinct from 'array' then
    perform catalog_private.fail('Dados do treino inválidos.');
  end if;

  for exercise_index in 0..jsonb_array_length(p_payload->'exercises') - 1 loop
    exercise_data := p_payload->'exercises'->exercise_index;
    if jsonb_typeof(exercise_data) is distinct from 'object'
      or jsonb_typeof(exercise_data->'sets') is distinct from 'array' then
      perform catalog_private.fail('A lista de séries está inválida.', null, 'sets');
    end if;
    if jsonb_array_length(exercise_data->'sets') > 2000 then
      perform catalog_private.fail('Cada exercício pode ter até 2.000 séries.', null, 'sets');
    end if;
    for set_data in select value from jsonb_array_elements(exercise_data->'sets') loop
      kind_value := set_data->>'kind';
      if jsonb_typeof(set_data) is distinct from 'object'
        or kind_value is null or kind_value not in ('warmup', 'recognition', 'working') then
        perform catalog_private.fail('Escolha o tipo da série.', null, 'kind');
      end if;
      if jsonb_typeof(set_data->'repsMin') is distinct from 'number'
        or jsonb_typeof(set_data->'repsMax') is distinct from 'number'
        or coalesce(set_data->>'repsMin', '') !~ '^[0-9]{1,4}$'
        or coalesce(set_data->>'repsMax', '') !~ '^[0-9]{1,4}$' then
        perform catalog_private.fail('Informe uma faixa inteira de repetições.', null, 'repetitions');
      end if;
      reps_min := (set_data->>'repsMin')::integer;
      reps_max := (set_data->>'repsMax')::integer;
      if reps_min not between 1 and 1000 or reps_max not between reps_min and 1000 then
        perform catalog_private.fail('Confira a faixa de repetições.', null, 'repetitions');
      end if;
      if set_data ? 'rirTarget' and jsonb_typeof(set_data->'rirTarget') not in ('null', 'number') then
        perform catalog_private.fail('O RIR deve ser falha, 1 ou 2 repetições em reserva.', null, 'rirTarget');
      end if;
      rir_text := set_data->>'rirTarget';
      if rir_text is null then rir_value := null;
      elsif rir_text in ('0', '1', '2') then rir_value := rir_text::smallint;
      else perform catalog_private.fail('O RIR deve ser falha, 1 ou 2 repetições em reserva.', null, 'rirTarget');
      end if;
    end loop;
    normalized_payload := jsonb_set(normalized_payload,
      array['exercises', exercise_index::text, 'blocks'],
      '[{"kind":"working","setCount":1,"repsMin":1,"repsMax":1}]'::jsonb, true);
  end loop;

  saved_workout_id := public.workout_save_grouped_v1(normalized_payload);
  delete from public.workout_prescription_blocks b
  using public.workout_exercises we
  where b.workout_exercise_id = we.id and we.workout_id = saved_workout_id;

  for exercise_data, exercise_index in
    select value, ordinality::integer from jsonb_array_elements(p_payload->'exercises') with ordinality
  loop
    select we.id into strict workout_exercise_id from public.workout_exercises we
    where we.workout_id = saved_workout_id and we.exercise_id = (exercise_data->>'exerciseId')::uuid;
    for set_data, set_position in
      select value, ordinality::integer from jsonb_array_elements(exercise_data->'sets') with ordinality
    loop
      kind_value := set_data->>'kind';
      reps_min := (set_data->>'repsMin')::integer;
      reps_max := (set_data->>'repsMax')::integer;
      rir_text := set_data->>'rirTarget';
      rir_value := case when rir_text in ('0', '1', '2') then rir_text::smallint else null end;
      insert into public.workout_prescription_sets(
        workout_exercise_id, position, kind, reps_min, reps_max, rir_target
      ) values (workout_exercise_id, set_position, kind_value, reps_min, reps_max, rir_value);
    end loop;
  end loop;
  return saved_workout_id;
end;
$$;

create function public.workout_execution_json(p_session_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; raw_plan jsonb; normalized_plan jsonb; normalized_sets jsonb;
begin
  result := public.workout_execution_json_grouped_v1(p_session_id);
  raw_plan := result->'plan';
  normalized_plan := public.workout_snapshot_individualize(raw_plan);
  select jsonb_set(normalized_plan, '{exercises}', coalesce(jsonb_agg(
    (exercise.value - 'exercise') || jsonb_build_object(
      'exercise', (exercise.value->'exercise') || jsonb_build_object(
        'media', case when media.id is null then exercise.value->'exercise'->'media' else jsonb_build_object(
          'id', media.id,
          'kind', media.media_kind,
          'mimeType', media.mime_type,
          'thumbnailMimeType', case
            when media.poster_path like '%.jpg' or media.poster_path like '%.jpeg' then 'image/jpeg'
            when media.poster_path like '%.webm' then 'video/webm'
            else null
          end,
          'hasThumbnail', media.poster_path is not null or media.media_kind='image'
        ) end
      )
    ) order by exercise.position
  ), '[]'::jsonb), true) into normalized_plan
  from jsonb_array_elements(coalesce(normalized_plan->'exercises', '[]'::jsonb))
    with ordinality exercise(value, position)
  left join public.catalog_media media
    on media.id=(exercise.value->'exercise'->'media'->>'id')::uuid;
  select coalesce(jsonb_agg(
    (item.value - 'blockPosition' - 'blockKind') || jsonb_build_object(
      'prescriptionSetPosition', case
        when item.prescription_set_position is not null then item.prescription_set_position
        when item.block_position is null then null
        else public.workout_legacy_set_position(
          raw_plan,
          item.exercise_id,
          item.block_position,
          item.ordinal
        )
      end,
      'kind', case item.block_kind
        when 'execution' then 'recognition'
        else item.block_kind
      end,
      'ordinal', item.exercise_ordinal
    ) order by item.position
  ), '[]'::jsonb) into normalized_sets
  from (
    select set_item.value, set_item.position, x.prescription_set_position,
      x.exercise_id, x.block_position, x.block_kind, x.ordinal,
      row_number() over (
        partition by x.exercise_id
        order by x.started_at, x.id
      )::integer as exercise_ordinal
    from jsonb_array_elements(coalesce(result->'sets', '[]'::jsonb))
      with ordinality set_item(value, position)
    join public.workout_execution_sets x
      on x.id=(set_item.value->>'id')::uuid and x.session_id=p_session_id
  ) item;
  return jsonb_set(jsonb_set(result, '{plan}', normalized_plan, true), '{sets}', normalized_sets, true);
end;
$$;

create function public.workout_execution_command(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  normalized_payload jsonb := p_payload;
  response jsonb;
  requested_position integer;
  target_session_id uuid;
  target_set_id uuid;
  snapshot jsonb;
  exercise_row jsonb;
  prescription jsonb;
  prescription_kind text;
begin
  if p_payload->>'type' = 'start_set' and p_payload ? 'prescriptionSetPosition' then
    if p_payload->'prescriptionSetPosition'='null'::jsonb then
      normalized_payload := p_payload || jsonb_build_object('blockPosition', null);
    else
      if coalesce(p_payload->>'prescriptionSetPosition','') !~ '^[0-9]{1,4}$'
        or (p_payload->>'prescriptionSetPosition')::integer not between 1 and 2000 then
        perform catalog_private.fail('Série prescrita inválida.');
      end if;
      requested_position := (p_payload->>'prescriptionSetPosition')::integer;
      normalized_payload := p_payload || jsonb_build_object('blockPosition', 1);
    end if;
  end if;
  response := public.workout_execution_command_grouped_v1(normalized_payload);
  if p_payload->>'type'='start_set' and requested_position is not null then
    target_session_id := (p_payload->>'sessionId')::uuid;
    target_set_id := (p_payload->>'setId')::uuid;
    select s.workout_snapshot into snapshot from public.workout_execution_sessions s
    where s.id=target_session_id and s.owner_id=auth.uid();
    select exercise.value into exercise_row
    from jsonb_array_elements(coalesce(snapshot->'exercises','[]'::jsonb)) exercise(value)
    where exercise.value->>'exerciseId'=(
      select s.current_exercise_id::text from public.workout_execution_sessions s
      where s.id=target_session_id and s.owner_id=auth.uid()
    );
    prescription := exercise_row->'sets'->(requested_position-1);
    if prescription is null then perform catalog_private.fail('Série não encontrada no plano.'); end if;
    prescription_kind := prescription->>'kind';
    update public.workout_execution_sets x
    set prescription_set_position=requested_position,
      block_kind=case prescription_kind when 'recognition' then 'execution' else prescription_kind end,
      prescribed_reps_min=(prescription->>'repsMin')::integer,
      prescribed_reps_max=(prescription->>'repsMax')::integer
    where x.id=target_set_id and x.session_id=target_session_id;
    if not found then perform catalog_private.fail('Série de execução não encontrada.'); end if;
    response := public.workout_execution_json(target_session_id);
  end if;
  return response;
end;
$$;

revoke all on function public.workout_library_read() from public, anon, authenticated;
revoke all on function public.workout_detail_read(uuid) from public, anon, authenticated;
revoke all on function public.workout_save(jsonb) from public, anon, authenticated;
revoke all on function public.workout_snapshot_individualize(jsonb) from public, anon, authenticated;
revoke all on function public.workout_legacy_set_position(jsonb, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.workout_execution_json(uuid) from public, anon, authenticated;
revoke all on function public.workout_execution_command(jsonb) from public, anon, authenticated;
revoke all on function public.workout_catalog_read() from public, anon, authenticated;
grant execute on function public.workout_library_read() to authenticated;
grant execute on function public.workout_detail_read(uuid) to authenticated;
grant execute on function public.workout_save(jsonb) to authenticated;
grant execute on function public.workout_execution_read(uuid) to authenticated;
grant execute on function public.workout_execution_command(jsonb) to authenticated;
grant execute on function public.workout_catalog_read() to authenticated;

notify pgrst, 'reload schema';
