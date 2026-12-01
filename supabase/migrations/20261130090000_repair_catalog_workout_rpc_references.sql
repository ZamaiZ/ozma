-- Repair PL/pgSQL references that incorrectly treated function names as row aliases.
-- CREATE OR REPLACE preserves the existing function owner, grants, and security mode.
do $repair$
declare
  function_definition text;
  old_reference text;
  new_reference text;
begin
  function_definition := pg_catalog.pg_get_functiondef(
    'public.catalog_command(jsonb)'::regprocedure
  );
  old_reference := 'catalog_command.result';
  if position(old_reference in function_definition) > 0 then
    if position('response_value jsonb' in function_definition) > 0 then
      new_reference := 'response_value';
      function_definition := replace(function_definition, old_reference, new_reference);
    elsif position('answer jsonb' in function_definition) > 0 then
      new_reference := 'answer';
      function_definition := replace(function_definition, old_reference, new_reference);
    elsif position('result jsonb' in function_definition) > 0 then
      function_definition := replace(
        function_definition,
        'declare',
        E'declare\n  operation_result jsonb;'
      );
      function_definition := replace(
        function_definition,
        'update public.catalog_operations set result=catalog_command.result where id=operation_id;',
        E'operation_result := result;\n  update public.catalog_operations set result=operation_result where id=operation_id;'
      );
    else
      raise exception 'Unexpected public.catalog_command(jsonb) result variable; refusing an unverified repair';
    end if;
    if position(old_reference in function_definition) > 0 then
      raise exception 'Catalog command repair did not remove its invalid result reference';
    end if;
    execute function_definition;
  end if;

  function_definition := pg_catalog.pg_get_functiondef(
    'public.workout_save(jsonb)'::regprocedure
  );
  if position('workout_save.workout_id' in function_definition) > 0
    or position('workout_save_grouped_v1.workout_id' in function_definition) > 0
    or position('we.workout_id = workout_id' in function_definition) > 0 then
    if position('saved_workout_id uuid' in function_definition) > 0 then
      if position('saved_workout_id := public.workout_save_grouped_v1(normalized_payload);' in function_definition) = 0 then
        raise exception 'Unexpected public.workout_save(jsonb) saved workout id assignment; refusing an unverified repair';
      end if;
    elsif position('workout_id uuid;' in function_definition) > 0 then
      if position('workout_id := public.workout_save_grouped_v1(normalized_payload);' in function_definition) = 0 then
        raise exception 'Unexpected public.workout_save(jsonb) workout id assignment; refusing an unverified repair';
      end if;
      function_definition := replace(
        function_definition,
        'workout_id uuid;',
        E'workout_id uuid;\n  saved_workout_id uuid;'
      );
      function_definition := replace(
        function_definition,
        'workout_id := public.workout_save_grouped_v1(normalized_payload);',
        E'workout_id := public.workout_save_grouped_v1(normalized_payload);\n  saved_workout_id := workout_id;'
      );
    else
      raise exception 'Unexpected public.workout_save(jsonb) workout id variable; refusing an unverified repair';
    end if;
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_save.workout_id',
      'we.workout_id = saved_workout_id'
    );
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_save_grouped_v1.workout_id',
      'we.workout_id = saved_workout_id'
    );
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_id',
      'we.workout_id = saved_workout_id'
    );
    if position('saved_workout_id uuid;' in function_definition) = 0
      or (
        position('saved_workout_id := workout_id;' in function_definition) = 0
        and position('saved_workout_id := public.workout_save_grouped_v1(normalized_payload);' in function_definition) = 0
      ) then
      raise exception 'Workout save repair did not establish a distinct saved workout id';
    end if;
    if position('workout_save.workout_id' in function_definition) > 0
      or position('workout_save_grouped_v1.workout_id' in function_definition) > 0
      or position('we.workout_id = workout_id' in function_definition) > 0 then
      raise exception 'Workout save repair did not remove its invalid workout id reference';
    end if;
    execute function_definition;
  end if;

  function_definition := pg_catalog.pg_get_functiondef(
    'public.workout_save_grouped_v1(jsonb)'::regprocedure
  );
  if position('workout_save_grouped_v1.workout_id' in function_definition) > 0
    or position('workout_save.workout_id' in function_definition) > 0
    or position('we.workout_id = workout_id' in function_definition) > 0 then
    if position('saved_workout_id uuid' in function_definition) > 0 then
      if position('saved_workout_id := public.workout_save_v1(normalized_payload);' in function_definition) = 0 then
        raise exception 'Unexpected public.workout_save_grouped_v1(jsonb) saved workout id assignment; refusing an unverified repair';
      end if;
    elsif position('workout_id uuid;' in function_definition) > 0 then
      if position('workout_id := public.workout_save_v1(normalized_payload);' in function_definition) = 0 then
        raise exception 'Unexpected public.workout_save_grouped_v1(jsonb) workout id assignment; refusing an unverified repair';
      end if;
      function_definition := replace(
        function_definition,
        'workout_id uuid;',
        E'workout_id uuid;\n  saved_workout_id uuid;'
      );
      function_definition := replace(
        function_definition,
        'workout_id := public.workout_save_v1(normalized_payload);',
        E'workout_id := public.workout_save_v1(normalized_payload);\n  saved_workout_id := workout_id;'
      );
    else
      raise exception 'Unexpected public.workout_save_grouped_v1(jsonb) workout id variable; refusing an unverified repair';
    end if;
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_save_grouped_v1.workout_id',
      'we.workout_id = saved_workout_id'
    );
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_save.workout_id',
      'we.workout_id = saved_workout_id'
    );
    function_definition := replace(
      function_definition,
      'we.workout_id = workout_id',
      'we.workout_id = saved_workout_id'
    );
    if position('saved_workout_id uuid;' in function_definition) = 0
      or (
        position('saved_workout_id := workout_id;' in function_definition) = 0
        and position('saved_workout_id := public.workout_save_v1(normalized_payload);' in function_definition) = 0
      ) then
      raise exception 'Grouped workout repair did not establish a distinct saved workout id';
    end if;
    if position('workout_save_grouped_v1.workout_id' in function_definition) > 0
      or position('workout_save.workout_id' in function_definition) > 0
      or position('we.workout_id = workout_id' in function_definition) > 0 then
      raise exception 'Grouped workout repair did not remove its invalid workout id reference';
    end if;
    execute function_definition;
  end if;
end;
$repair$;

notify pgrst, 'reload schema';
