-- Repair installations that already ran the original function definitions.
-- Qualifying each PL/pgSQL variable avoids changing database-wide settings.
do $repair$
declare
  function_definition text;
  ambiguous_reference text;
begin
  function_definition := pg_catalog.pg_get_functiondef(
    'public.catalog_command(jsonb)'::regprocedure
  );
  ambiguous_reference :=
    'update public.catalog_operations set result=result where id=operation_id;';
  if position(ambiguous_reference in function_definition) > 0 then
    function_definition := replace(
      function_definition,
      ambiguous_reference,
      'update public.catalog_operations set result=catalog_command.result where id=operation_id;'
    );
    execute function_definition;
  end if;

  function_definition := pg_catalog.pg_get_functiondef(
    'public.workout_save(jsonb)'::regprocedure
  );
  ambiguous_reference := 'we.workout_id = workout_id';
  if position(ambiguous_reference in function_definition) > 0 then
    function_definition := replace(
      function_definition,
      ambiguous_reference,
      'we.workout_id = workout_save.workout_id'
    );
    execute function_definition;
  end if;
end;
$repair$;
