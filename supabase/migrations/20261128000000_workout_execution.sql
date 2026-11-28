alter table public.workouts
  add column revision integer not null default 1 check (revision > 0);

alter function public.workout_library_read() rename to workout_library_read_v1;
alter function public.workout_detail_read(uuid) rename to workout_detail_read_v1;
alter function public.workout_save(jsonb) rename to workout_save_v1;

revoke all on function public.workout_library_read_v1() from public, anon, authenticated;
revoke all on function public.workout_detail_read_v1(uuid) from public, anon, authenticated;
revoke all on function public.workout_save_v1(jsonb) from public, anon, authenticated;

create function public.workout_library_read()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(
    entry.value || jsonb_build_object('revision', w.revision)
    order by w.updated_at desc, w.id
  ), '[]'::jsonb) into result
  from jsonb_array_elements(public.workout_library_read_v1()) entry(value)
  join public.workouts w on w.id = (entry.value->>'id')::uuid
  where w.owner_id = auth.uid();
  return result;
end;
$$;

create function public.workout_detail_read(p_workout_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; current_revision integer;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select w.revision into current_revision
  from public.workouts w where w.id = p_workout_id and w.owner_id = auth.uid();
  if current_revision is null then
    perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
  end if;
  result := public.workout_detail_read_v1(p_workout_id);
  return result || jsonb_build_object('revision', current_revision);
end;
$$;

create function public.workout_save(p_payload jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  caller_id uuid := auth.uid();
  saved_workout_id uuid;
  expected_revision integer;
  actual_revision integer;
  normalized_payload jsonb := p_payload;
  exercise_data jsonb;
  exercise_index integer;
begin
  if caller_id is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or jsonb_typeof(p_payload->'exercises') is distinct from 'array' then
    perform catalog_private.fail('Dados do treino inválidos.');
  end if;

  if nullif(p_payload->>'id', '') is not null then
    if coalesce(p_payload->>'revision', '') !~ '^[0-9]{1,10}$' then
      perform catalog_private.fail('Atualize o plano antes de salvar.', null, 'revision', 'conflict');
    end if;
    expected_revision := (p_payload->>'revision')::integer;
    select w.revision into actual_revision
    from public.workouts w
    where w.id = (p_payload->>'id')::uuid and w.owner_id = caller_id
    for update;
    if actual_revision is null then
      perform catalog_private.fail('Treino não encontrado.', null, null, 'not_found');
    end if;
    if actual_revision <> expected_revision then
      perform catalog_private.fail('Este plano mudou em outra tela. Atualize e revise antes de salvar.', null, null, 'conflict');
    end if;
  end if;

  for exercise_index in 0..jsonb_array_length(p_payload->'exercises') - 1 loop
    exercise_data := p_payload->'exercises'->exercise_index;
    if jsonb_typeof(exercise_data->'blocks') is distinct from 'array' then
      perform catalog_private.fail('A prescrição de blocos está inválida.', null, 'blocks');
    end if;
    if jsonb_array_length(exercise_data->'blocks') = 0 then
      normalized_payload := jsonb_set(
        normalized_payload,
        array['exercises', exercise_index::text, 'blocks'],
        '[{"kind":"working","setCount":1,"repsMin":1,"repsMax":1}]'::jsonb
      );
    end if;
  end loop;

  saved_workout_id := public.workout_save_v1(normalized_payload);

  for exercise_data in
    select value from jsonb_array_elements(p_payload->'exercises')
  loop
    if jsonb_array_length(exercise_data->'blocks') = 0 then
      delete from public.workout_prescription_blocks b
      using public.workout_exercises we
      where b.workout_exercise_id = we.id
        and we.workout_id = saved_workout_id
        and we.exercise_id = (exercise_data->>'exerciseId')::uuid;
    end if;
  end loop;

  if nullif(p_payload->>'id', '') is not null then
    update public.workouts
    set revision = revision + 1
    where id = saved_workout_id and owner_id = caller_id;
  end if;
  return saved_workout_id;
end;
$$;

create table public.workout_execution_sessions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  workout_revision integer not null check (workout_revision > 0),
  workout_snapshot jsonb not null check (jsonb_typeof(workout_snapshot) = 'object'),
  status text not null default 'active' check (status in ('active', 'completed')),
  current_exercise_id uuid not null,
  current_set_id uuid,
  rest_ends_at timestamptz,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  revision integer not null default 1 check (revision > 0),
  constraint workout_execution_finished_check
    check ((status = 'active' and ended_at is null) or (status = 'completed' and ended_at is not null))
);

create unique index workout_execution_one_active_per_owner
  on public.workout_execution_sessions(owner_id) where status = 'active';
create index workout_execution_owner_history
  on public.workout_execution_sessions(owner_id, started_at desc);

create table public.workout_execution_sets (
  id uuid primary key,
  session_id uuid not null references public.workout_execution_sessions(id) on delete cascade,
  exercise_id uuid not null,
  exercise_name text not null,
  exercise_position integer not null check (exercise_position > 0),
  block_position integer,
  block_kind text not null check (block_kind in ('warmup', 'execution', 'working', 'free')),
  ordinal integer not null check (ordinal > 0),
  prescribed_reps_min integer,
  prescribed_reps_max integer,
  repetitions integer check (repetitions between 0 and 1000),
  load_kg numeric(8,2) check (load_kg between 0 and 10000),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  rest_duration_seconds integer not null default 0 check (rest_duration_seconds between 0 and 3600),
  rest_started_at timestamptz,
  rest_ends_at timestamptz,
  rest_ended_at timestamptz,
  check ((block_position is null) = (block_kind = 'free')),
  check ((prescribed_reps_min is null) = (prescribed_reps_max is null)),
  check (prescribed_reps_min is null or prescribed_reps_max >= prescribed_reps_min)
);

create index workout_execution_sets_session_order
  on public.workout_execution_sets(session_id, exercise_position, block_position, ordinal);
alter table public.workout_execution_sessions
  add constraint workout_execution_current_set_fk
  foreign key (current_set_id) references public.workout_execution_sets(id) on delete set null;

create table public.workout_execution_operations (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  session_id uuid not null,
  request jsonb not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, operation_id)
);

create table public.workout_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workout_push_jobs (
  id uuid primary key default gen_random_uuid(),
  action_operation_id uuid not null default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid not null references public.workout_push_subscriptions(id) on delete cascade,
  session_id uuid not null references public.workout_execution_sessions(id) on delete cascade,
  due_at timestamptz not null,
  expected_revision integer not null,
  attempts integer not null default 0,
  locked_until timestamptz,
  delivered_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (subscription_id, session_id, due_at)
);
create index workout_push_jobs_ready on public.workout_push_jobs(due_at)
  where delivered_at is null;

alter table public.workout_execution_sessions enable row level security;
alter table public.workout_execution_sets enable row level security;
alter table public.workout_execution_operations enable row level security;
alter table public.workout_push_subscriptions enable row level security;
alter table public.workout_push_jobs enable row level security;
revoke all on public.workout_execution_sessions, public.workout_execution_sets,
  public.workout_execution_operations, public.workout_push_subscriptions,
  public.workout_push_jobs from public, anon, authenticated;

create function public.workout_execution_json(p_session_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  select jsonb_build_object(
    'id', s.id,
    'planId', s.workout_id,
    'planRevision', s.workout_revision,
    'plan', s.workout_snapshot,
    'status', s.status,
    'currentExerciseId', s.current_exercise_id,
    'activeSetId', s.current_set_id,
    'restEndsAt', s.rest_ends_at,
    'startedAt', s.started_at,
    'endedAt', s.ended_at,
    'revision', s.revision,
    'sets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id,
        'exerciseId', x.exercise_id,
        'exerciseName', x.exercise_name,
        'exercisePosition', x.exercise_position,
        'blockPosition', x.block_position,
        'blockKind', x.block_kind,
        'ordinal', x.ordinal,
        'prescribedRepsMin', x.prescribed_reps_min,
        'prescribedRepsMax', x.prescribed_reps_max,
        'repetitions', x.repetitions,
        'loadKg', x.load_kg,
        'startedAt', x.started_at,
        'completedAt', x.completed_at,
        'restDurationSeconds', x.rest_duration_seconds,
        'restStartedAt', x.rest_started_at,
        'restEndsAt', x.rest_ends_at,
        'restEndedAt', x.rest_ended_at,
        'actualRestSeconds', case when x.rest_started_at is null then 0 else greatest(0,
          floor(extract(epoch from (coalesce(x.rest_ended_at, least(now(), x.rest_ends_at, now())) - x.rest_started_at)))::integer
        ) end
      ) order by x.started_at, x.id)
      from public.workout_execution_sets x where x.session_id = s.id
    ), '[]'::jsonb)
  ) into result
  from public.workout_execution_sessions s
  where s.id = p_session_id and s.owner_id = auth.uid();
  if result is null then
    perform catalog_private.fail('Execução não encontrada.', null, null, 'not_found');
  end if;
  return result;
end;
$$;

create function public.workout_execution_read(p_session_id uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_session_id is not null then
    return public.workout_execution_json(p_session_id);
  end if;
  select coalesce(jsonb_agg(public.workout_execution_json(s.id)
    order by (s.status = 'active') desc, s.started_at desc), '[]'::jsonb)
  into result
  from (
    select id, status, started_at
    from public.workout_execution_sessions
    where owner_id = auth.uid()
    order by (status = 'active') desc, started_at desc
    limit 60
  ) s;
  return result;
end;
$$;

create function public.workout_execution_broadcast()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; record_id uuid;
begin
  if tg_op = 'DELETE' then
    owner := old.owner_id;
    record_id := old.id;
  else
    owner := new.owner_id;
    record_id := new.id;
  end if;
  perform realtime.send(
    jsonb_build_object('id', record_id, 'entity', tg_table_name),
    tg_op, 'workouts:' || owner::text, true
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger workout_sessions_broadcast
after insert or update or delete on public.workout_execution_sessions
for each row execute function public.workout_execution_broadcast();
create trigger workouts_owner_broadcast
after insert or update or delete on public.workouts
for each row execute function public.workout_execution_broadcast();

create function public.workout_execution_command(p_payload jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare
  caller uuid := auth.uid();
  operation uuid;
  session_id uuid;
  session_row public.workout_execution_sessions%rowtype;
  old_operation public.workout_execution_operations%rowtype;
  command text;
  requested_plan uuid;
  requested_revision integer;
  plan_snapshot jsonb;
  exercise_id uuid;
  exercise_row jsonb;
  block_row jsonb;
  block_position integer;
  block_kind text;
  set_ordinal integer;
  set_id uuid;
  actual_repetitions integer;
  load_value numeric(8,2);
  rest_seconds integer;
  expected_session_revision integer;
  response jsonb;
begin
  if caller is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or coalesce(p_payload->>'operationId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or coalesce(p_payload->>'type', '') not in ('start', 'select_exercise', 'start_set', 'complete_set', 'edit_set', 'acknowledge_rest', 'finish') then
    perform catalog_private.fail('Ação de execução inválida.');
  end if;
  operation := (p_payload->>'operationId')::uuid;
  command := p_payload->>'type';
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(caller::text || ':' || operation::text, 0)
  );

  select * into old_operation from public.workout_execution_operations
  where owner_id = caller and operation_id = operation;
  if found then
    if old_operation.request <> p_payload then
      perform catalog_private.fail('O identificador desta ação já foi usado com outros dados.', null, null, 'conflict');
    end if;
    return public.workout_execution_json(old_operation.session_id);
  end if;

  if command = 'start' then
    if coalesce(p_payload->>'sessionId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(p_payload->>'planId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(p_payload->>'planRevision', '') !~ '^[0-9]{1,10}$' then
      perform catalog_private.fail('Escolha um plano salvo para começar.');
    end if;
    session_id := (p_payload->>'sessionId')::uuid;
    requested_plan := (p_payload->>'planId')::uuid;
    requested_revision := (p_payload->>'planRevision')::integer;
    plan_snapshot := public.workout_detail_read(requested_plan);
    if (plan_snapshot->>'revision')::integer <> requested_revision then
      perform catalog_private.fail('O plano mudou em outro dispositivo. Atualize antes de começar.', null, null, 'conflict');
    end if;
    if jsonb_array_length(plan_snapshot->'exercises') = 0 then
      perform catalog_private.fail('O plano precisa ter pelo menos um exercício.');
    end if;
    exercise_id := (plan_snapshot->'exercises'->0->>'exerciseId')::uuid;
    insert into public.workout_execution_sessions (
      id, owner_id, workout_id, workout_revision, workout_snapshot, current_exercise_id
    ) values (
      session_id, caller, requested_plan, requested_revision, plan_snapshot, exercise_id
    );
  else
    if coalesce(p_payload->>'sessionId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      perform catalog_private.fail('Execução não encontrada.', null, null, 'not_found');
    end if;
    session_id := (p_payload->>'sessionId')::uuid;
    select * into session_row from public.workout_execution_sessions
    where id = session_id and owner_id = caller for update;
    if not found then perform catalog_private.fail('Execução não encontrada.', null, null, 'not_found'); end if;
    if session_row.status <> 'active' and command <> 'edit_set' then
      perform catalog_private.fail('Esta execução já foi encerrada.', null, null, 'conflict');
    end if;
    if coalesce(p_payload->>'expectedRevision', '') !~ '^[0-9]{1,10}$' then
      perform catalog_private.fail('Atualize a execução antes de sincronizar.', null, null, 'conflict');
    end if;
    expected_session_revision := (p_payload->>'expectedRevision')::integer;
    if expected_session_revision <> session_row.revision
      and not (
        command = 'acknowledge_rest'
        and p_payload->>'restEndsAt' is not null
        and session_row.rest_ends_at = (p_payload->>'restEndsAt')::timestamptz
      ) then
      perform catalog_private.fail('Esta execução mudou em outro dispositivo. Seus dados locais foram preservados.', null, null, 'conflict');
    end if;

    if command = 'select_exercise' then
      if session_row.current_set_id is not null then
        perform catalog_private.fail('Conclua ou descarte a série atual antes de trocar de exercício.', null, null, 'in_use');
      end if;
      if coalesce(p_payload->>'exerciseId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        perform catalog_private.fail('Escolha um exercício deste plano.');
      end if;
      exercise_id := (p_payload->>'exerciseId')::uuid;
      if not exists(select from jsonb_array_elements(session_row.workout_snapshot->'exercises') e(value)
        where (e.value->>'exerciseId')::uuid = exercise_id) then
        perform catalog_private.fail('O exercício não pertence a este plano.');
      end if;
      update public.workout_execution_sessions set current_exercise_id = exercise_id, revision = revision + 1
      where id = session_id;

    elsif command = 'start_set' then
      if session_row.current_set_id is not null then
        perform catalog_private.fail('Conclua a série atual antes de iniciar outra.', null, null, 'in_use');
      end if;
      if session_row.rest_ends_at is not null and session_row.rest_ends_at > now() then
        perform catalog_private.fail('O descanso ainda está em andamento.', null, null, 'in_use');
      end if;
      select e.value into exercise_row
      from jsonb_array_elements(session_row.workout_snapshot->'exercises') e(value)
      where (e.value->>'exerciseId')::uuid = session_row.current_exercise_id;
      if exercise_row is null then perform catalog_private.fail('Exercício não encontrado no plano.'); end if;
      if nullif(p_payload->>'blockPosition', '') is null then
        block_position := null;
        block_kind := 'free';
        block_row := null;
      else
        if p_payload->>'blockPosition' !~ '^[0-9]{1,2}$' then perform catalog_private.fail('Bloco inválido.'); end if;
        block_position := (p_payload->>'blockPosition')::integer;
      select blocks.value into block_row
      from jsonb_array_elements(exercise_row->'blocks') with ordinality blocks(value, position)
        where blocks.position = block_position;
        if block_row is null then perform catalog_private.fail('Bloco inválido.'); end if;
        block_kind := block_row->>'kind';
      end if;
      select count(*) + 1 into set_ordinal from public.workout_execution_sets x
      where x.session_id = session_id and x.exercise_id = session_row.current_exercise_id
        and x.block_position is not distinct from block_position;
      if coalesce(p_payload->>'setId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        perform catalog_private.fail('Série inválida.');
      end if;
      set_id := (p_payload->>'setId')::uuid;
      insert into public.workout_execution_sets (
        id, session_id, exercise_id, exercise_name, exercise_position, block_position,
        block_kind, ordinal, prescribed_reps_min, prescribed_reps_max
      ) values (
        set_id, session_id, session_row.current_exercise_id,
        exercise_row->'exercise'->>'name', (exercise_row->>'position')::integer,
        block_position, block_kind, set_ordinal,
        case when block_row is null then null else (block_row->>'repsMin')::integer end,
        case when block_row is null then null else (block_row->>'repsMax')::integer end
      );
      update public.workout_execution_sessions
      set current_set_id = set_id, rest_ends_at = null, revision = revision + 1
      where id = session_id;

    elsif command = 'complete_set' then
      if session_row.current_set_id is null then
        perform catalog_private.fail('Inicie uma série antes de concluí-la.', null, null, 'conflict');
      end if;
      if p_payload->>'setId' is distinct from session_row.current_set_id::text then
        perform catalog_private.fail('A série ativa mudou em outro dispositivo.', null, null, 'conflict');
      end if;
      if coalesce(p_payload->>'repetitions', '') !~ '^[0-9]{1,4}$'
        or coalesce(p_payload->>'restSeconds', '') !~ '^[0-9]{1,4}$' then
        perform catalog_private.fail('Informe repetições e descanso válidos.');
      end if;
      actual_repetitions := (p_payload->>'repetitions')::integer;
      rest_seconds := (p_payload->>'restSeconds')::integer;
      if actual_repetitions not between 0 and 1000 or rest_seconds not between 0 and 3600 then
        perform catalog_private.fail('Confira as repetições e o tempo de descanso.');
      end if;
      if p_payload ? 'loadKg' and jsonb_typeof(p_payload->'loadKg') not in ('null', 'number') then
        perform catalog_private.fail('A carga deve ser informada em quilos.');
      end if;
      load_value := nullif(p_payload->>'loadKg', '')::numeric;
      if load_value is not null and load_value not between 0 and 10000 then
        perform catalog_private.fail('A carga deve estar entre 0 e 10.000 kg.');
      end if;
      update public.workout_execution_sets as x
      set repetitions = actual_repetitions,
        load_kg = load_value,
        completed_at = now(),
        rest_duration_seconds = rest_seconds,
        rest_started_at = case when rest_seconds > 0 then now() else null end,
        rest_ends_at = case when rest_seconds > 0 then now() + make_interval(secs => rest_seconds) else null end
      where x.id = session_row.current_set_id and x.session_id = session_id and x.completed_at is null;
      if not found then perform catalog_private.fail('Esta série já foi concluída.', null, null, 'conflict'); end if;
      update public.workout_execution_sessions
      set current_set_id = null,
        rest_ends_at = case when rest_seconds > 0 then now() + make_interval(secs => rest_seconds) else null end,
        revision = revision + 1
      where id = session_id;
      if rest_seconds > 0 then
        insert into public.workout_push_jobs(
          owner_id, subscription_id, session_id, due_at, expected_revision, action_operation_id
        )
        select caller, sub.id, session_id,
          now() + make_interval(secs => rest_seconds),
          session_row.revision + 1,
          pg_catalog.md5(session_id::text || ':' || extract(epoch from (now() + make_interval(secs => rest_seconds)))::text)::uuid
        from public.workout_push_subscriptions sub where sub.owner_id = caller
        on conflict (subscription_id, session_id, due_at) do nothing;
      end if;

    elsif command = 'edit_set' then
      if coalesce(p_payload->>'setId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        or coalesce(p_payload->>'repetitions', '') !~ '^[0-9]{1,4}$' then
        perform catalog_private.fail('Dados da série inválidos.');
      end if;
      actual_repetitions := (p_payload->>'repetitions')::integer;
      load_value := nullif(p_payload->>'loadKg', '')::numeric;
      if actual_repetitions not between 0 and 1000 or (load_value is not null and load_value not between 0 and 10000) then
        perform catalog_private.fail('Confira repetições e carga.');
      end if;
      update public.workout_execution_sets as x
      set repetitions = actual_repetitions, load_kg = load_value
      where x.id = (p_payload->>'setId')::uuid and x.session_id = session_id and x.completed_at is not null;
      if not found then perform catalog_private.fail('Série não encontrada.', null, null, 'not_found'); end if;
      update public.workout_execution_sessions set revision = revision + 1 where id = session_id;

    elsif command = 'acknowledge_rest' then
      if p_payload->>'restEndsAt' is not null
        and session_row.rest_ends_at is distinct from (p_payload->>'restEndsAt')::timestamptz then
        perform catalog_private.fail('Este alarme pertence a um descanso que já mudou.', null, null, 'conflict');
      end if;
      if session_row.rest_ends_at is not null then
        update public.workout_execution_sets as x
        set rest_ended_at = coalesce(rest_ended_at, now())
        where x.session_id = session_id and x.rest_ends_at = session_row.rest_ends_at and x.rest_ended_at is null;
        update public.workout_execution_sessions
        set rest_ends_at = null, revision = revision + 1 where id = session_id;
      end if;

    elsif command = 'finish' then
      update public.workout_execution_sets as x
      set rest_ended_at = coalesce(rest_ended_at, now())
      where x.session_id = session_id and x.rest_started_at is not null and x.rest_ended_at is null;
      update public.workout_execution_sessions
      set status = 'completed', ended_at = now(), rest_ends_at = null,
        current_set_id = null, revision = revision + 1
      where id = session_id;
    end if;
  end if;

  response := public.workout_execution_json(session_id);
  insert into public.workout_execution_operations(owner_id, operation_id, session_id, request, response)
  values (caller, operation, session_id, p_payload, response);
  return response;
end;
$$;

create function public.workout_push_subscribe(
  p_endpoint text, p_p256dh text, p_auth text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare subscription_id uuid;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_endpoint !~ '^https://'
    or length(p_endpoint) > 2048
    or length(p_p256dh) not between 40 and 256
    or length(p_auth) not between 12 and 128 then
    perform catalog_private.fail('A inscrição de notificações está inválida.');
  end if;
  insert into public.workout_push_subscriptions(owner_id, endpoint, p256dh, auth_secret)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh,
    auth_secret = excluded.auth_secret,
    updated_at = now()
  where public.workout_push_subscriptions.owner_id = auth.uid()
  returning id into subscription_id;
  if subscription_id is null then
    perform catalog_private.fail('Esta inscrição pertence a outra conta.', null, null, 'forbidden');
  end if;

  insert into public.workout_push_jobs(
    owner_id, subscription_id, session_id, due_at, expected_revision, action_operation_id
  )
  select auth.uid(), subscription_id, s.id, s.rest_ends_at, s.revision,
    pg_catalog.md5(s.id::text || ':' || extract(epoch from s.rest_ends_at)::text)::uuid
  from public.workout_execution_sessions s
  where s.owner_id = auth.uid() and s.status = 'active'
    and s.rest_ends_at is not null
  on conflict (subscription_id, session_id, due_at) do nothing;
  return subscription_id;
end;
$$;

create function public.workout_push_unsubscribe(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  delete from public.workout_push_subscriptions
  where owner_id = auth.uid() and endpoint = p_endpoint;
end;
$$;

create function public.workout_push_claim(p_limit integer default 25)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
  update public.workout_push_jobs j
  set delivered_at = now(), locked_until = null, last_error = 'timer no longer active'
  where j.delivered_at is null and exists (
    select from public.workout_execution_sessions s
    where s.id = j.session_id
      and (s.status <> 'active' or s.rest_ends_at is distinct from j.due_at)
  );
  with ready as (
    select j.id
    from public.workout_push_jobs j
    join public.workout_execution_sessions s on s.id = j.session_id
    where j.delivered_at is null and j.due_at <= now()
      and coalesce(j.locked_until, '-infinity'::timestamptz) <= now()
      and s.status = 'active' and s.rest_ends_at = j.due_at
    order by j.due_at, j.id
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    for update of j skip locked
  ), claimed as (
    update public.workout_push_jobs j
    set locked_until = now() + interval '1 minute', attempts = attempts + 1
    from ready r where j.id = r.id
    returning j.id, j.session_id, j.due_at, j.subscription_id,
      j.expected_revision, j.action_operation_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'jobId', c.id,
    'sessionId', c.session_id,
    'dueAt', c.due_at,
    'subscription', jsonb_build_object(
      'endpoint', sub.endpoint, 'p256dh', sub.p256dh, 'auth', sub.auth_secret
    ),
    'expectedRevision', c.expected_revision,
    'ownerId', s.owner_id,
    'operationId', c.action_operation_id,
    'planName', s.workout_snapshot->>'name',
    'exerciseName', (
      select e.value->'exercise'->>'name'
      from jsonb_array_elements(s.workout_snapshot->'exercises') e(value)
      where (e.value->>'exerciseId')::uuid = s.current_exercise_id
      limit 1
    )
  ) order by c.due_at), '[]'::jsonb) into result
  from claimed c
  join public.workout_push_subscriptions sub on sub.id = c.subscription_id
  join public.workout_execution_sessions s on s.id = c.session_id;
  return result;
end;
$$;

create function public.workout_push_finish(p_job_id uuid, p_success boolean, p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
  update public.workout_push_jobs
  set delivered_at = case when p_success then now() else null end,
    locked_until = case when p_success then null else now() + make_interval(
      secs => least(300, 15 * power(2, greatest(attempts - 1, 0))::integer)
    ) end,
    last_error = case when p_success then null else left(coalesce(p_error, 'push failed'), 500) end
  where id = p_job_id and delivered_at is null;
end;
$$;

create function public.workout_push_remove_endpoint(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then raise insufficient_privilege; end if;
  delete from public.workout_push_subscriptions where endpoint = p_endpoint;
end;
$$;

revoke all on function public.workout_library_read() from public, anon, authenticated;
revoke all on function public.workout_detail_read(uuid) from public, anon, authenticated;
revoke all on function public.workout_save(jsonb) from public, anon, authenticated;
revoke all on function public.workout_execution_json(uuid) from public, anon, authenticated;
revoke all on function public.workout_execution_read(uuid) from public, anon, authenticated;
revoke all on function public.workout_execution_broadcast() from public, anon, authenticated;
revoke all on function public.workout_execution_command(jsonb) from public, anon, authenticated;
revoke all on function public.workout_push_subscribe(text, text, text) from public, anon, authenticated;
revoke all on function public.workout_push_unsubscribe(text) from public, anon, authenticated;
revoke all on function public.workout_push_claim(integer) from public, anon, authenticated;
revoke all on function public.workout_push_finish(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.workout_push_remove_endpoint(text) from public, anon, authenticated;
grant execute on function public.workout_library_read() to authenticated;
grant execute on function public.workout_detail_read(uuid) to authenticated;
grant execute on function public.workout_save(jsonb) to authenticated;
grant execute on function public.workout_execution_read(uuid) to authenticated;
grant execute on function public.workout_execution_command(jsonb) to authenticated;
grant execute on function public.workout_push_subscribe(text, text, text) to authenticated;
grant execute on function public.workout_push_unsubscribe(text) to authenticated;
grant execute on function public.workout_push_claim(integer) to service_role;
grant execute on function public.workout_push_finish(uuid, boolean, text) to service_role;
grant execute on function public.workout_push_remove_endpoint(text) to service_role;

create policy workout_receive_private_broadcast on realtime.messages
for select to authenticated using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = ('workouts:' || (select auth.uid())::text)
);

notify pgrst, 'reload schema';
