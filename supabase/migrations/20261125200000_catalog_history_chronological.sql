-- Keep keyset pagination stable when event IDs and timestamps have different orders.
create index if not exists catalog_history_chronological on public.catalog_history(entity, record_id, created_at desc, id desc);

create or replace function public.catalog_read(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  ent text:=p->>'entity'; action text:=p->>'action'; desired boolean:=coalesce(p->>'status','active')='active';
  term text:=lower(btrim(coalesce(p->>'search',''))); pg integer:=greatest(coalesce((p->>'page')::int,1),1);
  n integer:=least(greatest(coalesce((p->>'pageSize')::int,20),1),200);
  sort_key text:=coalesce(p->>'sortBy','name'); descending boolean:=p->>'sortDirection'='desc';
  out_data jsonb;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;

  if action='media' then
    select to_jsonb(case when p->>'poster'='1' then m.poster_path else m.path end) into out_data
    from public.catalog_media m where id=(p->>'id')::uuid and (exists(select from public.exercises where media_id=m.id) or exists(select from public.exercise_snapshots where media_id=m.id));

  elsif action='detail' then
    select catalog_private.record_json(r) into out_data from catalog_private.records r where r.entity=ent and r.id=(p->>'id')::uuid;

  elsif action='history' then
    with cursor_row as (
      select created_at, id from public.catalog_history
      where entity=ent and record_id=(p->>'id')::uuid and id=(p->>'cursor')::bigint
    ), h as (
      select * from public.catalog_history where entity=ent and record_id=(p->>'id')::uuid
      and (p->>'cursor' is null or (created_at, id) < (select created_at, id from cursor_row))
      order by created_at desc, id desc limit 21
    ), page as (select * from h order by created_at desc, id desc limit 20)
    select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',id::text,'createdAt',created_at,'actorName',actor_name,'changes',changes) order by created_at desc, id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from h)>20 then (array_agg(id order by created_at asc, id asc))[1]::text end) into out_data from page;

  elsif action='list' then
    with filtered as (
      select r from catalog_private.records r where r.entity=ent and
      (p->>'groupId' is null or r.group_id=(p->>'groupId')::uuid) and (
      case when ent='group' and coalesce((p->>'grid')::boolean,false) then
        (r.is_active=desired and strpos(lower(r.name),term)>0) or exists (
          select from catalog_private.records e where e.group_id=r.id and (e.is_active and e.group_active)=desired
          and strpos(lower(concat_ws(' ',e.name,e.group_name,e.media_name,e.mime_type)),term)>0)
      when ent='exercise' then (r.is_active and r.group_active)=desired and strpos(lower(concat_ws(' ',r.name,r.group_name,r.media_name,r.mime_type)),term)>0
      else r.is_active=desired and strpos(lower(r.name),term)>0 end)),
    ranked as (select r,row_number() over(order by
      case when sort_key='exerciseCount' and descending then (r).exercise_count end desc,
      case when sort_key='exerciseCount' and not coalesce(descending,false) then (r).exercise_count end,
      case when sort_key='isActive' and descending then (r).is_active end desc,
      case when sort_key='isActive' and not coalesce(descending,false) then (r).is_active end,
      case when sort_key='muscleGroupName' and descending then lower((r).group_name) end desc,
      case when sort_key='muscleGroupName' and not coalesce(descending,false) then lower((r).group_name) end,
      case when sort_key='name' and descending then lower((r).name) end desc,lower((r).name),(r).id) pos from filtered),
    sliced as (select * from ranked where pos between (pg::bigint-1)*n+1 and pg::bigint*n)
    select jsonb_build_object('rows',coalesce(jsonb_agg(catalog_private.record_json(r) order by pos),'[]'::jsonb),
      'total',(select count(*) from filtered),'page',pg,'pageSize',n,'hasMore',(select count(*) from filtered)>pg::bigint*n) into out_data from sliced;

  else raise exception 'Consulta inválida.'; end if;

  return out_data;
end $$;
