-- Repair catalog and grouped-workout function definitions already installed.
-- Keep variable resolution local to each statement; do not change database settings.
do $repair$
declare
  function_definition text;
  old_reference text;
  stale_qualified_reference text;
  new_reference text;
begin
  function_definition := pg_catalog.pg_get_functiondef(
    'public.catalog_command(jsonb)'::regprocedure
  );
  old_reference := $old$and (manifest->>'entity'='group' or r.group_id=group_id)$old$;
  new_reference := $new$and (manifest->>'entity'='group' or r.group_id=(item->>'muscleGroupId')::uuid)$new$;
  if position(old_reference in function_definition) > 0 then
    function_definition := replace(function_definition, old_reference, new_reference);
    execute function_definition;
  elsif position(new_reference in function_definition) = 0 then
    raise exception 'Unexpected public.catalog_command(jsonb) definition; refusing an unverified repair';
  end if;

  function_definition := pg_catalog.pg_get_functiondef(
    'public.workout_save_grouped_v1(jsonb)'::regprocedure
  );
  old_reference := 'we.workout_id = workout_id';
  stale_qualified_reference := 'we.workout_id = workout_save.workout_id';
  new_reference := 'we.workout_id = workout_save_grouped_v1.workout_id';
  if position(old_reference in function_definition) > 0
    or position(stale_qualified_reference in function_definition) > 0 then
    function_definition := replace(function_definition, old_reference, new_reference);
    function_definition := replace(
      function_definition,
      stale_qualified_reference,
      new_reference
    );
    execute function_definition;
  elsif position(new_reference in function_definition) = 0
    and position('we.workout_id = saved_workout_id' in function_definition) = 0 then
    raise exception 'Unexpected public.workout_save_grouped_v1(jsonb) definition; refusing an unverified repair';
  end if;
end;
$repair$;

notify pgrst, 'reload schema';
