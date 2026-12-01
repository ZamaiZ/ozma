alter function public.workout_execution_command(jsonb)
  rename to workout_execution_command_before_short_discard;

revoke all on function public.workout_execution_command_before_short_discard(jsonb)
  from public, anon, authenticated;

create table public.workout_execution_discarded_sessions (
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  discard_operation_id uuid not null,
  discarded_at timestamptz not null default now(),
  primary key (owner_id, session_id)
);

alter table public.workout_execution_discarded_sessions enable row level security;
revoke all on public.workout_execution_discarded_sessions from public, anon, authenticated;

create function public.workout_execution_discard(p_session_id uuid, p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then raise insufficient_privilege; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(caller::text || ':workout-session:' || p_session_id::text, 0)
  );

  insert into public.workout_execution_discarded_sessions(owner_id, session_id, discard_operation_id)
  values (caller, p_session_id, p_operation_id)
  on conflict (owner_id, session_id) do nothing;

  delete from public.workout_execution_operations
  where owner_id = caller and session_id = p_session_id;

  delete from public.workout_execution_sessions
  where owner_id = caller and id = p_session_id;

  return jsonb_build_object('type', 'discarded', 'sessionId', p_session_id);
end;
$$;

revoke all on function public.workout_execution_discard(uuid, uuid) from public, anon, authenticated;

create function public.workout_execution_command(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  command text;
  session_id uuid;
  requested_operation_id uuid;
  session_started_at timestamptz;
  requested_started_at timestamptz;
  previous_request jsonb;
  execution_response jsonb;
begin
  if caller is null then raise insufficient_privilege; end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
    or coalesce(p_payload->>'operationId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or coalesce(p_payload->>'sessionId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or coalesce(p_payload->>'type', '') not in (
      'start', 'select_exercise', 'start_set', 'complete_set', 'edit_set',
      'acknowledge_rest', 'finish', 'discard'
    ) then
    perform catalog_private.fail('Ação de execução inválida.');
  end if;

  command := p_payload->>'type';
  session_id := (p_payload->>'sessionId')::uuid;
  requested_operation_id := (p_payload->>'operationId')::uuid;

  if command = 'discard' then
    return public.workout_execution_discard(session_id, requested_operation_id);
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(caller::text || ':workout-session:' || session_id::text, 0)
  );

  if exists (
    select 1 from public.workout_execution_discarded_sessions discarded
    where discarded.owner_id = caller and discarded.session_id = session_id
  ) then
    return jsonb_build_object('type', 'discarded', 'sessionId', session_id);
  end if;

  if command = 'finish' then
    select operation.request into previous_request
    from public.workout_execution_operations operation
    where operation.owner_id = caller and operation.operation_id = requested_operation_id;

    if found then
      if previous_request <> p_payload then
        perform catalog_private.fail('O identificador desta ação já foi usado com outros dados.', null, null, 'conflict');
      end if;
      return public.workout_execution_json(session_id);
    end if;

    select session.started_at into session_started_at
    from public.workout_execution_sessions session
    where session.id = session_id and session.owner_id = caller;

    if session_started_at is not null
      and pg_catalog.clock_timestamp() < session_started_at + interval '5 minutes' then
      perform catalog_private.fail(
        'Treinos com menos de 5 minutos não serão registrados.',
        null,
        null,
        'too_short'
      );
    end if;
  end if;

  execution_response := public.workout_execution_command_before_short_discard(p_payload);

  if command = 'start' and p_payload ? 'startedAt' then
    begin
      requested_started_at := (p_payload->>'startedAt')::timestamptz;
    exception when others then
      perform catalog_private.fail('Data de início inválida.');
    end;

    update public.workout_execution_sessions
    set started_at = least(requested_started_at, pg_catalog.clock_timestamp())
    where id = session_id and owner_id = caller;

    execution_response := public.workout_execution_json(session_id);
    update public.workout_execution_operations operation
    set response = execution_response
    where operation.owner_id = caller and operation.operation_id = requested_operation_id;
  end if;

  return execution_response;
end;
$$;

revoke all on function public.workout_execution_command(jsonb) from public, anon, authenticated;
grant execute on function public.workout_execution_command(jsonb) to authenticated;

notify pgrst, 'reload schema';
