
-- All catalog writes go through catalog_command. Existing SELECT access remains.
alter table public.muscle_groups add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now(), add column revision integer not null default 1;

create table public.catalog_media (
  id uuid primary key default gen_random_uuid(), path text unique not null,
  poster_path text unique, name text not null, size bigint not null, mime_type text not null
);

alter table public.exercises add column is_active boolean not null default true,
  add column updated_at timestamptz not null default now(), add column revision integer not null default 1,
  add column media_id uuid references public.catalog_media on delete restrict;

create table public.exercise_snapshots (
  id uuid primary key default gen_random_uuid(), exercise_id uuid not null references public.exercises on delete restrict,
  muscle_group_id uuid not null references public.muscle_groups on delete restrict,
  exercise_name text not null, group_name text not null, exercise_revision integer not null,
  media_id uuid references public.catalog_media on delete restrict, captured_at timestamptz not null default now()
);

create table public.catalog_history (
  id bigint generated always as identity primary key, entity text not null, record_id uuid not null,
  actor_id uuid not null, actor_name text not null, created_at timestamptz not null default now(), changes jsonb not null
);

create index catalog_history_lookup on public.catalog_history(entity,record_id,id desc);
create index catalog_snapshot_exercise on public.exercise_snapshots(exercise_id);
create index catalog_snapshot_group on public.exercise_snapshots(muscle_group_id);
create index catalog_snapshot_media on public.exercise_snapshots(media_id);

create table public.catalog_operations (
  id uuid primary key, owner_id uuid not null, manifest jsonb not null, result jsonb,
  expires_at timestamptz not null default now() + interval '4 hours'
);

create index catalog_operations_pending on public.catalog_operations(expires_at) where result is null;

alter table public.catalog_media enable row level security;
alter table public.catalog_history enable row level security;
alter table public.catalog_operations enable row level security;
alter table public.exercise_snapshots enable row level security;

revoke all on public.catalog_media,public.catalog_history,public.catalog_operations,public.exercise_snapshots from public,anon,authenticated;
revoke insert,update,delete on public.muscle_groups,public.exercises from public,anon,authenticated;

drop policy muscle_groups_insert_admin on public.muscle_groups;
drop policy exercises_insert_admin on public.exercises;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalog-media','catalog-media',false,52428800,array['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm']);

create schema if not exists catalog_private;

revoke all on schema catalog_private from public,anon,authenticated;

create view catalog_private.records as
select 'group'::text as entity,g.id, g.name,g.is_active,g.revision,
  null::uuid as group_id,null::text as group_name,null::boolean as group_active,
  (select count(*) from public.exercises e where e.muscle_group_id=g.id) exercise_count,
  null::uuid as media_id,null::text as media_name,null::bigint as media_size,null::text as mime_type,false as has_poster,
  not exists(select from public.exercises e where e.muscle_group_id=g.id)
    and not exists(select from public.exercise_snapshots s where s.muscle_group_id=g.id) can_delete
from public.muscle_groups g
union all
select 'exercise',e.id,e.name,e.is_active,e.revision,g.id,g.name,g.is_active,
  null::bigint,m.id,m.name,m.size,m.mime_type,m.poster_path is not null,
  not exists(select from public.exercise_snapshots s where s.exercise_id=e.id)
from public.exercises e join public.muscle_groups g on g.id=e.muscle_group_id
left join public.catalog_media m on m.id=e.media_id;

create function catalog_private.record_json(r catalog_private.records) returns jsonb
language sql immutable set search_path='' as $$
select jsonb_build_object('entity',r.entity,'id',r.id,'name',r.name,'isActive',r.is_active,'revision',r.revision,'canDelete',r.can_delete)
|| case when r.entity='group' then jsonb_build_object('exerciseCount',r.exercise_count) else
jsonb_build_object('muscleGroupId',r.group_id,'muscleGroupName',r.group_name,'groupIsActive',r.group_active,'media',
case when r.media_id is not null then jsonb_build_object('id',r.media_id,'name',r.media_name,'size',r.media_size,'mimeType',r.mime_type,
'kind',case when r.mime_type like 'video/%' then 'video' when r.mime_type='image/gif' then 'gif' else 'image' end,
'url','/api/catalog/media?id='||r.media_id::text,'thumbnailUrl',case when r.has_poster then '/api/catalog/media?id='||r.media_id::text||'&poster=1' end) end) end;
$$;

create function public.catalog_read(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
    with h as (select * from public.catalog_history where entity=ent and record_id=(p->>'id')::uuid
      and (p->>'cursor' is null or id<(p->>'cursor')::bigint) order by id desc limit 21),
    page as (select * from h order by id desc limit 20)
    select jsonb_build_object('rows',coalesce(jsonb_agg(jsonb_build_object('id',id::text,'createdAt',created_at,'actorName',actor_name,'changes',changes) order by id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from h)>20 then min(id)::text end) into out_data from page;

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

create function catalog_private.fail(msg text, client_id text default null, field_name text default null, reason text default 'validation') returns void
language plpgsql set search_path='' as $$
begin
  raise exception using errcode='P0001',message=msg,
    detail=jsonb_build_object('code',reason,'clientId',client_id,'field',field_name)::text;
end $$;

create function catalog_private.audit(ent text, rid uuid, before_data jsonb, after_data jsonb) returns void
language plpgsql set search_path='' as $$
declare delta jsonb; actor text;
begin
  select jsonb_agg(jsonb_build_object('field',k,'before',before_data->k,'after',after_data->k) order by k)
  into delta from (select distinct jsonb_object_keys(coalesce(before_data,'{}') || coalesce(after_data,'{}')) k) keys
  where (before_data->k) is distinct from (after_data->k) and coalesce(before_data->k,after_data->k) <> 'null'::jsonb
     or (before_data->k='null'::jsonb and after_data->k <> 'null'::jsonb);

  if delta is null then return; end if;

  select coalesce(nullif(btrim(raw_user_meta_data->>'display_name'),''),nullif(btrim(raw_user_meta_data->>'full_name'),''),nullif(btrim(raw_user_meta_data->>'name'),''),email,'Administrador')
    into actor from auth.users where id=auth.uid();

  insert into public.catalog_history(entity,record_id,actor_id,actor_name,changes) values(ent,rid,auth.uid(),actor,delta);
end $$;

create function catalog_private.audit_data(ent text,rid uuid) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('name',r.name,'isActive',r.is_active) || case when ent='exercise' then
 jsonb_build_object('muscleGroupName',r.group_name,'media',r.media_name) else '{}'::jsonb end
from catalog_private.records r where r.entity=ent and r.id=rid;
$$;

create function public.catalog_command(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  action text:=p->>'action'; ent text:=p->>'entity'; op_id uuid:=(p->>'operationId')::uuid;
  manifest jsonb; op public.catalog_operations; item jsonb; f jsonb; rid uuid; cid uuid; gid uuid;
  rec catalog_private.records; group_active boolean; nm text; intent text; key_name text; keys_seen text[]:='{}';
  ids_seen uuid[]:='{}'; uids uuid[]:='{}'; total_size bigint:=0; file_size bigint; mime text;
  old_data jsonb; new_data jsonb; media_id_new uuid; path_base text; thumb text; answer jsonb:='[]'; flag boolean;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;

  -- One administrator, infrequent writes. Serialize checks and writes across all RPC calls.
  perform pg_advisory_xact_lock(183765221);

  if action in ('prepare','commit','upload') then
    if op_id is null then perform catalog_private.fail('Operação inválida.'); end if;

    select * into op from public.catalog_operations where id=op_id for update;

    if found and op.owner_id<>auth.uid() then raise insufficient_privilege; end if;

    if action='prepare' then
      manifest:=p-'action';
      if op.id is not null and op.manifest<>manifest then perform catalog_private.fail('O lote mudou. Inicie outra operação.',null,null,'conflict'); end if;
      if op.result is not null then return jsonb_build_object('result',op.result); end if;
    else
      if op.id is null then perform catalog_private.fail('Operação inexistente.'); end if;
      manifest:=op.manifest;
      if action='commit' and op.result is not null then return op.result; end if;
    end if;

    if op.expires_at<=now() then perform catalog_private.fail('O prazo do envio expirou. Salve novamente.',null,null,'expired'); end if;

    ent:=manifest->>'entity';

    if action='upload' then
      if op.result is not null then perform catalog_private.fail('Operação já finalizada.'); end if;
      select value into f from jsonb_array_elements(manifest->'uploads') where value->>'clientId'=p->>'clientId';
      if f is null then perform catalog_private.fail('Arquivo fora do manifesto.'); end if;
      return f||jsonb_build_object('path',auth.uid()::text||'/'||op_id::text||'/'||(f->>'clientId'));
    end if;

    if ent is null or ent not in ('group','exercise') or jsonb_typeof(manifest->'items') is distinct from 'array'
      or jsonb_typeof(manifest->'uploads') is distinct from 'array' then perform catalog_private.fail('Manifesto inválido.'); end if;

    if jsonb_array_length(manifest->'items') not between 1 and 25 or jsonb_array_length(manifest->'uploads')>25 then perform catalog_private.fail('Use de 1 a 25 registros por lote.'); end if;

    for f in select value from jsonb_array_elements(manifest->'uploads') loop
      cid:=(f->>'clientId')::uuid; mime:=f->>'mimeType'; file_size:=(f->>'size')::bigint;

      if ent<>'exercise' or cid is null or cid=any(uids) or coalesce(length(f->>'name'),0) not between 1 and 255
        or coalesce(f->>'digest','') !~ '^[0-9a-f]{64}$' or mime is null or mime not in ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm')
        or file_size is null or file_size not between 1 and (case when mime like 'video/%' then 52428800 else 10485760 end)
      then perform catalog_private.fail('Arquivo inválido.',cid::text,'media'); end if;

      total_size:=total_size+file_size; uids:=array_append(uids,cid);
    end loop;

    if total_size>262144000 then perform catalog_private.fail('O lote excede 250 MiB.'); end if;

    for item in select value from jsonb_array_elements(manifest->'items') loop
      cid:=(item->>'clientId')::uuid; rid:=(item->>'id')::uuid; gid:=(item->>'muscleGroupId')::uuid;
      nm:=btrim(item->>'name'); intent:=coalesce(item->>'mediaIntent','keep');

      if cid is null or exists(select from jsonb_array_elements(manifest->'items') x where x->>'clientId'=cid::text group by x->>'clientId' having count(*)>1)
        or rid=any(ids_seen) then perform catalog_private.fail('Entrada repetida.',cid::text,'name'); end if;

      if rid is not null then ids_seen:=array_append(ids_seen,rid); end if;

      if nm is null or length(nm) not between 2 and (case when ent='group' then 80 else 120 end) then perform catalog_private.fail('Confira o tamanho do nome.',cid::text,'name'); end if;

      if intent not in ('keep','remove','replace') or (intent='replace')<>(cid=any(uids)) or (ent='group' and intent<>'keep') then perform catalog_private.fail('Seleção de mídia inválida.',cid::text,'media'); end if;

      select * into rec from catalog_private.records where entity=ent and id=rid;

      if rid is not null and (rec.id is null or rec.revision is distinct from (item->>'revision')::int) then
        perform catalog_private.fail('O registro mudou em outra sessão. Reabra a edição.',cid::text,'revision','conflict'); end if;

      if ent='exercise' then
        select is_active into group_active from public.muscle_groups where id=gid;
        if group_active is null or (not group_active and gid is distinct from rec.group_id) then perform catalog_private.fail('Selecione um grupo ativo.',cid::text,'muscleGroupId'); end if;
      end if;

      key_name:=coalesce(gid::text,'')||lower(nm);

      if key_name=any(keys_seen) or exists(select from catalog_private.records r where r.entity=ent and lower(btrim(r.name))=lower(nm)
        and (ent='group' or group_id=gid) and id is distinct from rid) then perform catalog_private.fail('Nome já cadastrado.',cid::text,'name','duplicate'); end if;

      keys_seen:=array_append(keys_seen,key_name);

      if action='prepare' then continue; end if;

      old_data:=catalog_private.audit_data(ent,rid);

      if ent='group' then
        if rid is null then insert into public.muscle_groups(name) values(nm) returning id into rid;
        elsif nm<>rec.name then update public.muscle_groups set name=nm,revision=revision+1,updated_at=now() where id=rid; end if;
      else
        media_id_new:=rec.media_id;

        if intent='remove' then media_id_new:=null;
        elsif intent='replace' then
          select value into f from jsonb_array_elements(manifest->'uploads') where value->>'clientId'=cid::text;

          path_base:=auth.uid()::text||'/'||op_id::text||'/'||cid::text;

          if not exists(select from storage.objects where bucket_id='catalog-media' and name=path_base||'/original'
            and (metadata->>'size')::bigint=(f->>'size')::bigint and metadata->>'mimetype'=f->>'mimeType') then
            perform catalog_private.fail('Envio incompleto. Tente salvar novamente.',cid::text,'media'); end if;

          select name into thumb from storage.objects where bucket_id='catalog-media' and name=path_base||'/poster';

          insert into public.catalog_media(path,poster_path,name,size,mime_type)
            values(path_base||'/original',thumb,f->>'name',(f->>'size')::bigint,f->>'mimeType') returning id into media_id_new;
        end if;

        if rid is null then insert into public.exercises(name,muscle_group_id,media_id) values(nm,gid,media_id_new) returning id into rid;
        elsif (nm,gid,media_id_new) is distinct from (rec.name,rec.group_id,rec.media_id) then
          update public.exercises set name=nm,muscle_group_id=gid,media_id=media_id_new,revision=revision+1,updated_at=now() where id=rid;
        end if;
      end if;

      new_data:=catalog_private.audit_data(ent,rid);

      if ent='exercise' and intent='replace' and rec.media_id is not null and old_data->>'media'=new_data->>'media' then
        new_data:=jsonb_set(new_data,'{media}',to_jsonb((new_data->>'media')||' (substituída)')); end if;

      perform catalog_private.audit(ent,rid,old_data,new_data);

      answer:=answer||jsonb_build_array(jsonb_build_object('clientId',cid,'id',rid));
    end loop;

    if exists(select from unnest(uids) u where not exists(select from jsonb_array_elements(manifest->'items') i where (i->>'clientId')::uuid=u)) then
      perform catalog_private.fail('Arquivo sem registro correspondente.'); end if;

    if action='prepare' then
      insert into public.catalog_operations(id,owner_id,manifest) values(op_id,auth.uid(),manifest) on conflict(id) do nothing;
      return jsonb_build_object('result',null);
    end if;

    answer:=jsonb_build_object('items',answer);

    update public.catalog_operations set result=answer where id=op_id; return answer;

  elsif action='inline' then
    nm:=btrim(p->>'name'); nm:=upper(left(nm,1))||substr(nm,2);

    if nm is null or length(nm) not between 2 and 80 then perform catalog_private.fail('Use entre 2 e 80 caracteres.',null,'name'); end if;

    select id into rid from public.muscle_groups where lower(btrim(name))=lower(nm);

    if rid is null then insert into public.muscle_groups(name) values(nm) returning id into rid;
      perform catalog_private.audit('group',rid,null,catalog_private.audit_data('group',rid));
    elsif not (select is_active from public.muscle_groups where id=rid) then perform catalog_private.fail('Já existe um grupo inativo com esse nome.',null,'name'); end if;

    return public.catalog_read(jsonb_build_object('action','detail','entity','group','id',rid));

  elsif action in ('status','delete') and ent in ('group','exercise') then
    rid:=(p->>'id')::uuid;

    select * into rec from catalog_private.records where entity=ent and id=rid;

    if rec.id is null or rec.revision is distinct from (p->>'revision')::int then perform catalog_private.fail('O registro mudou em outra sessão.',null,'revision','conflict'); end if;

    old_data:=catalog_private.audit_data(ent,rid);

    if action='delete' then
      if not rec.can_delete then perform catalog_private.fail('Este registro está em uso.',null,null,'in_use'); end if;
      if ent='group' then delete from public.muscle_groups where id=rid; else delete from public.exercises where id=rid; end if;
      new_data:=null;
    else
      flag:=(p->>'isActive')::boolean;

      if flag is null then perform catalog_private.fail('Status inválido.'); end if;
      if flag=rec.is_active then return '{}'::jsonb; end if;

      if ent='group' then update public.muscle_groups set is_active=flag,updated_at=now(),revision=revision+1 where id=rid;
      else update public.exercises set is_active=flag,updated_at=now(),revision=revision+1 where id=rid; end if;

      new_data:=catalog_private.audit_data(ent,rid);
    end if;

    perform catalog_private.audit(ent,rid,old_data,new_data); return '{}'::jsonb;
  end if;

  perform catalog_private.fail('Comando inválido.'); return null;
end $$;

-- Future workout completion calls this within its authorized database transaction.
-- No application role can request arbitrary snapshots.
create function catalog_private.capture_exercise(p_exercise uuid) returns uuid
language plpgsql set search_path='' as $$
declare snapshot_id uuid;
begin
  perform pg_advisory_xact_lock(183765221);

  insert into public.exercise_snapshots(exercise_id,muscle_group_id,exercise_name,group_name,exercise_revision,media_id)
    select e.id,g.id,e.name,g.name,e.revision,e.media_id from public.exercises e
    join public.muscle_groups g on g.id=e.muscle_group_id where e.id=p_exercise returning id into strict snapshot_id;

  return snapshot_id;
end $$;

-- Retire unreferenced metadata transactionally before offering paths for removal.
-- Storage API deletion is repeatable: objects remain candidates until actually deleted.
create function public.catalog_cleanup_candidates() returns table(path text)
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(183765221);

  delete from public.catalog_operations where expires_at<=now();

  delete from public.catalog_media m where not exists(select from public.exercises e where e.media_id=m.id)
    and not exists(select from public.exercise_snapshots s where s.media_id=m.id);

  return query select o.name from storage.objects o where o.bucket_id='catalog-media'
    and not exists(select from public.catalog_media m where m.path=o.name or m.poster_path=o.name)
    and not exists(select from public.catalog_operations op where op.id::text=split_part(o.name,'/',2)
      and op.result is null and op.expires_at>now())
    order by o.created_at,o.name limit 100;
end $$;

create function public.catalog_can_read_media(object_path text) returns boolean language sql stable security definer set search_path='' as $$
  select public.is_platform_admin() and exists (select from public.catalog_media m
    where (m.path=object_path or m.poster_path=object_path) and
      (exists(select from public.exercises e where e.media_id=m.id) or exists(select from public.exercise_snapshots s where s.media_id=m.id)));
$$;

create policy catalog_media_read on storage.objects for select to authenticated using
(bucket_id='catalog-media' and public.catalog_can_read_media(name));

revoke all on all functions in schema catalog_private from public,anon,authenticated;

revoke all on function public.catalog_command(jsonb), public.catalog_read(jsonb),public.catalog_can_read_media(text),public.catalog_cleanup_candidates() from public,anon,authenticated;

grant execute on function public.catalog_command(jsonb), public.catalog_read(jsonb),public.catalog_can_read_media(text) to authenticated;

grant execute on function public.catalog_cleanup_candidates() to service_role;

create table public.catalog_verified_uploads (
  path text primary key, object_id uuid not null, digest text not null,
  verified_at timestamptz not null default now()
);

alter table public.catalog_verified_uploads enable row level security;

revoke all on public.catalog_verified_uploads from public,anon,authenticated;

grant insert,select,update,delete on public.catalog_verified_uploads to service_role;

create function catalog_private.require_verified_media() returns trigger
language plpgsql set search_path='' as $$
declare expected_hash text;
begin
  select f->>'digest' into expected_hash from public.catalog_operations op,
  lateral jsonb_array_elements(op.manifest->'uploads') f where op.id::text=split_part(new.path,'/',2)
    and op.owner_id::text=split_part(new.path,'/',1) and f->>'clientId'=split_part(new.path,'/',3);

  if expected_hash is null or not exists(select from public.catalog_verified_uploads v join storage.objects o on o.id=v.object_id
    where v.path=new.path and o.name=v.path and o.bucket_id='catalog-media' and v.digest=expected_hash)
  then perform catalog_private.fail('O arquivo ainda não foi verificado.',split_part(new.path,'/',3),'media'); end if;

  if new.poster_path is not null and not exists(select from public.catalog_verified_uploads v join storage.objects o on o.id=v.object_id
    where v.path=new.poster_path and o.name=v.path and o.bucket_id='catalog-media' and o.metadata->>'mimetype'='image/jpeg') then
    perform catalog_private.fail('A miniatura ainda não foi verificada.',split_part(new.path,'/',3),'media'); end if;

  return new;
end $$;

create trigger catalog_media_verified before insert on public.catalog_media for each row execute function catalog_private.require_verified_media();

revoke all on function catalog_private.require_verified_media() from public,anon,authenticated;

notify pgrst,'reload schema';
