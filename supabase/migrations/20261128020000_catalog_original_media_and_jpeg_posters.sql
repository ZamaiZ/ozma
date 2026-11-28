update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm'],
  file_size_limit = 52428800
where id = 'catalog-media';

create or replace function catalog_private.catalog_upload_format(source_mime text)
returns table(path_extension text, stored_mime text, media_kind text, needs_thumbnail boolean)
language sql immutable set search_path = '' as $$
  select
    case source_mime
      when 'image/jpeg' then 'jpg'
      when 'image/png' then 'png'
      when 'image/webp' then 'webp'
      when 'image/gif' then 'gif'
      when 'video/mp4' then 'mp4'
      when 'video/webm' then 'webm'
      else null
    end,
    case when source_mime in ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm')
      then source_mime else null end,
    case
      when source_mime = 'image/gif' then 'gif'
      when source_mime like 'video/%' then 'video'
      when source_mime in ('image/jpeg','image/png','image/webp') then 'image'
      else null
    end,
    source_mime = 'image/gif' or source_mime like 'video/%';
$$;

revoke all on function catalog_private.catalog_upload_format(text) from public, anon, authenticated;

create or replace view catalog_private.records as
select 'group'::text as entity,g.id,g.name,g.is_active,g.revision,
  null::uuid as group_id,null::text as group_name,null::boolean as group_active,
  (select count(*) from public.exercises e where e.muscle_group_id=g.id) exercise_count,
  null::uuid as media_id,null::text as media_name,null::bigint as media_size,
  null::text as mime_type,false as has_poster,
  not exists(select from public.exercises e where e.muscle_group_id=g.id)
    and not exists(select from public.exercise_snapshots s where s.muscle_group_id=g.id) can_delete,
  null::text as media_kind,
  null::text as poster_mime_type
from public.muscle_groups g
union all
select 'exercise',e.id,e.name,e.is_active,e.revision,g.id,g.name,g.is_active,
  null::bigint,m.id,m.name,m.size,m.mime_type,m.poster_path is not null,
  not exists(select from public.exercise_snapshots s where s.exercise_id=e.id)
    and not exists(select from public.workout_exercises we where we.exercise_id=e.id),
  m.media_kind,
  case
    when m.poster_path like '%.jpg' or m.poster_path like '%.jpeg' then 'image/jpeg'
    when m.poster_path like '%.webm' then 'video/webm'
    else null
  end
from public.exercises e
join public.muscle_groups g on g.id=e.muscle_group_id
left join public.catalog_media m on m.id=e.media_id;

create or replace function catalog_private.record_json(r catalog_private.records) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'entity',r.entity,'id',r.id,'name',r.name,'isActive',r.is_active,
    'revision',r.revision,'canDelete',r.can_delete
  ) || case when r.entity='group' then jsonb_build_object('exerciseCount',r.exercise_count) else
    jsonb_build_object(
      'muscleGroupId',r.group_id,
      'muscleGroupName',r.group_name,
      'groupIsActive',r.group_active,
      'media',case when r.media_id is not null then jsonb_build_object(
        'id',r.media_id,'name',r.media_name,'size',r.media_size,
        'mimeType',r.mime_type,'thumbnailMimeType',r.poster_mime_type,
        'kind',r.media_kind,
        'url','/api/catalog/media?id='||r.media_id::text,
        'thumbnailUrl',case when r.has_poster then '/api/catalog/media?id='||r.media_id::text||'&poster=1' end
      ) end
    ) end;
$$;

alter function public.catalog_command(jsonb) rename to catalog_command_webm_v1;
revoke all on function public.catalog_command_webm_v1(jsonb) from public, anon, authenticated;

create or replace function catalog_private.require_verified_media() returns trigger
language plpgsql set search_path = '' as $$
declare
  expected_hash text;
  source_mime text;
  stored_mime text;
  stored_extension text;
  stored_kind text;
  expected_path text;
  expected_thumbnail text;
  expected_thumbnail_mime text;
  expected_poster_hash text;
  needs_thumbnail boolean;
  migrated boolean;
  legacy_converted boolean;
  legacy_poster boolean;
begin
  migrated := new.path ~ '^media-webm/[0-9a-f-]{36}/original[.]webm$';

  if migrated then
    if auth.role() is distinct from 'service_role' then
      perform catalog_private.fail('A migração WebM requer acesso de serviço.');
    end if;
    expected_hash := (select v.source_digest from public.catalog_verified_uploads v where v.path=new.path);
    expected_path := new.path;
    expected_thumbnail := regexp_replace(new.path,'original[.]webm$','poster.webm');
    stored_mime := 'video/webm';
    stored_kind := new.media_kind;
    expected_thumbnail_mime := 'video/webm';
    needs_thumbnail := new.media_kind in ('gif','video');
  else
    select f->>'digest',f->>'mimeType',f->'poster'->>'digest'
      into expected_hash,source_mime,expected_poster_hash
    from public.catalog_operations op,
      lateral jsonb_array_elements(op.manifest->'uploads') f
    where op.id::text=split_part(new.path,'/',2)
      and op.owner_id::text=split_part(new.path,'/',1)
      and f->>'clientId'=split_part(new.path,'/',3);

    select media_format.path_extension,media_format.stored_mime,
      media_format.media_kind,media_format.needs_thumbnail
    into stored_extension,stored_mime,stored_kind,needs_thumbnail
    from catalog_private.catalog_upload_format(source_mime) media_format;
    legacy_converted := source_mime in ('image/jpeg','image/png','image/webp')
      and new.path like '%/original.webm' and new.mime_type='video/webm';
    legacy_poster := needs_thumbnail and new.poster_path like '%/poster.webm';

    expected_path := split_part(new.path,'/',1)||'/'||split_part(new.path,'/',2)||'/'||
      split_part(new.path,'/',3)||'/original.'||case when legacy_converted then 'webm' else stored_extension end;
    expected_thumbnail := split_part(new.path,'/',1)||'/'||split_part(new.path,'/',2)||'/'||
      split_part(new.path,'/',3)||case when legacy_poster then '/poster.webm' else '/poster.jpg' end;
    expected_thumbnail_mime := case when legacy_poster then 'video/webm' else 'image/jpeg' end;
    if legacy_converted then stored_mime := 'video/webm'; end if;
  end if;

  if expected_hash is null or expected_hash !~ '^[0-9a-f]{64}$'
    or stored_mime is null
    or new.path<>expected_path
    or new.mime_type<>stored_mime
    or new.media_kind<>stored_kind
    or (new.poster_path is not null)<>needs_thumbnail
    or not exists(
      select from public.catalog_verified_uploads v
      join storage.objects o on o.id=v.object_id
      where v.path=new.path and o.name=v.path and o.bucket_id='catalog-media'
        and v.source_digest=expected_hash and v.digest ~ '^[0-9a-f]{64}$'
        and o.metadata->>'mimetype'=stored_mime
        and ((migrated or legacy_converted) or v.digest=expected_hash)
    ) then
    perform catalog_private.fail('A mídia ainda não foi verificada.',split_part(new.path,'/',3),'media');
  end if;

  if needs_thumbnail then
    if new.poster_path<>expected_thumbnail
      or not exists(
        select from public.catalog_verified_uploads v
        join storage.objects o on o.id=v.object_id
        where v.path=new.poster_path and o.name=v.path and o.bucket_id='catalog-media'
          and v.source_digest=expected_hash and v.digest ~ '^[0-9a-f]{64}$'
          and o.metadata->>'mimetype'=expected_thumbnail_mime
          and (legacy_poster or v.digest=expected_poster_hash)
      ) then
      perform catalog_private.fail('A miniatura ainda não foi verificada.',split_part(new.path,'/',3),'media');
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.catalog_command(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  action text := p->>'action';
  operation_id uuid := (p->>'operationId')::uuid;
  manifest jsonb;
  operation_row public.catalog_operations;
  upload_row jsonb;
  item jsonb;
  poster jsonb;
  record_row catalog_private.records;
  client_id uuid;
  record_id uuid;
  group_id uuid;
  group_active boolean;
  name_value text;
  intent text;
  duplicate_key text;
  seen_names text[] := '{}';
  seen_records uuid[] := '{}';
  upload_ids uuid[] := '{}';
  total_size bigint := 0;
  processed_size bigint := 0;
  source_size bigint;
  poster_size bigint;
  source_mime text;
  extension_value text;
  stored_mime text;
  stored_kind text;
  needs_thumbnail boolean;
  source_path text;
  poster_path text;
  thumbnail_path text;
  thumbnail_name text;
  media_id_value uuid;
  old_data jsonb;
  new_data jsonb;
  response_value jsonb := '[]'::jsonb;
  active_value boolean;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;

  if action not in ('prepare','upload','commit') then
    return public.catalog_command_webm_v1(p);
  end if;
  perform pg_advisory_xact_lock(183765221);
  if operation_id is null then perform catalog_private.fail('Operação inválida.'); end if;

  if action='prepare' then
    if jsonb_typeof(p->'uploads')='array' then
      for upload_row in select value from jsonb_array_elements(p->'uploads') loop
        source_mime := upload_row->>'mimeType';
        select media_format.needs_thumbnail into needs_thumbnail
        from catalog_private.catalog_upload_format(source_mime) media_format;
        poster := upload_row->'poster';
        source_size := (upload_row->>'size')::bigint;
        total_size := total_size + source_size;
        if needs_thumbnail then
          if jsonb_typeof(poster) is distinct from 'object'
            or poster->>'mimeType' is distinct from 'image/jpeg'
            or coalesce(length(poster->>'name'),0) not between 1 and 255
            or coalesce(poster->>'digest','') !~ '^[0-9a-f]{64}$'
            or coalesce(poster->>'size','') !~ '^[0-9]{1,8}$' then
            perform catalog_private.fail('A prévia JPEG da mídia está inválida.',upload_row->>'clientId','media');
          end if;
          if (poster->>'size')::bigint not between 1 and 2097152 then
            perform catalog_private.fail('A prévia JPEG excede o tamanho permitido.',upload_row->>'clientId','media');
          end if;
          total_size := total_size + (poster->>'size')::bigint;
        end if;
        if not needs_thumbnail and poster is not null and jsonb_typeof(poster)<>'null' then
          perform catalog_private.fail('Este arquivo não deve enviar uma miniatura separada.',upload_row->>'clientId','media');
        end if;
      end loop;
      if total_size > 262144000 then perform catalog_private.fail('O lote excede 250 MiB.'); end if;
    end if;
    return public.catalog_command_webm_v1(p);
  end if;

  select * into operation_row from public.catalog_operations where id=operation_id for update;
  if not found then perform catalog_private.fail('Operação inexistente.'); end if;
  if operation_row.owner_id<>auth.uid() then raise insufficient_privilege; end if;
  if operation_row.expires_at<=now() then
    perform catalog_private.fail('O prazo do envio expirou. Salve novamente.',null,null,'expired');
  end if;
  manifest := operation_row.manifest;
  if action='upload' then
    if operation_row.result is not null then perform catalog_private.fail('Operação já finalizada.'); end if;
    return public.catalog_command_webm_v1(p);
  end if;
  if operation_row.result is not null then return operation_row.result; end if;

  if jsonb_typeof(manifest->'items') is distinct from 'array'
    or jsonb_typeof(manifest->'uploads') is distinct from 'array'
    or jsonb_array_length(manifest->'items') not between 1 and 25
    or jsonb_array_length(manifest->'uploads')>25 then
    perform catalog_private.fail('Manifesto inválido.');
  end if;
  if manifest->>'entity' not in ('group','exercise') then perform catalog_private.fail('Manifesto inválido.'); end if;

  for upload_row in select value from jsonb_array_elements(manifest->'uploads') loop
    client_id := (upload_row->>'clientId')::uuid;
    source_mime := upload_row->>'mimeType';
    source_size := (upload_row->>'size')::bigint;
    select media_format.needs_thumbnail into needs_thumbnail
      from catalog_private.catalog_upload_format(source_mime) media_format;
    poster := upload_row->'poster';
    if manifest->>'entity'<>'exercise' or client_id is null or client_id=any(upload_ids)
      or coalesce(length(upload_row->>'name'),0) not between 1 and 255
      or coalesce(upload_row->>'digest','') !~ '^[0-9a-f]{64}$'
      or source_mime not in ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm')
      or source_size is null or source_size not between 1 and
        (case when source_mime like 'video/%' then 52428800 else 10485760 end) then
      perform catalog_private.fail('Arquivo inválido.',client_id::text,'media');
    end if;
    if needs_thumbnail then
      if jsonb_typeof(poster) is distinct from 'object'
        or poster->>'mimeType' is distinct from 'image/jpeg'
        or coalesce(poster->>'digest','') !~ '^[0-9a-f]{64}$'
        or coalesce(length(poster->>'name'),0) not between 1 and 255
        or coalesce(poster->>'size','') !~ '^[0-9]{1,8}$' then
        perform catalog_private.fail('A miniatura JPEG da mídia está inválida.',client_id::text,'media');
      end if;
      poster_size := (poster->>'size')::bigint;
      if poster_size not between 1 and 2097152 then
        perform catalog_private.fail('A miniatura JPEG excede o tamanho permitido.',client_id::text,'media');
      end if;
    else
      if poster is not null and jsonb_typeof(poster)<>'null' then
        perform catalog_private.fail('Miniatura inesperada para este arquivo.',client_id::text,'media');
      end if;
      poster_size := 0;
    end if;
    total_size := total_size + source_size + poster_size;
    upload_ids := array_append(upload_ids,client_id);
  end loop;
  if total_size>262144000 then perform catalog_private.fail('O lote excede 250 MiB.'); end if;

  for item in select value from jsonb_array_elements(manifest->'items') loop
    client_id := (item->>'clientId')::uuid;
    record_id := (item->>'id')::uuid;
    group_id := (item->>'muscleGroupId')::uuid;
    name_value := btrim(item->>'name');
    intent := coalesce(item->>'mediaIntent','keep');
    if client_id is null or exists(
      select from jsonb_array_elements(manifest->'items') x
      where x->>'clientId'=client_id::text group by x->>'clientId' having count(*)>1
    ) or record_id=any(seen_records) then
      perform catalog_private.fail('Entrada repetida.',client_id::text,'name');
    end if;
    if record_id is not null then seen_records:=array_append(seen_records,record_id); end if;
    if name_value is null or length(name_value) not between 2 and
      (case when manifest->>'entity'='group' then 80 else 120 end) then
      perform catalog_private.fail('Confira o tamanho do nome.',client_id::text,'name');
    end if;
    if intent not in ('keep','remove','replace') or (intent='replace')<>(client_id=any(upload_ids))
      or (manifest->>'entity'='group' and intent<>'keep') then
      perform catalog_private.fail('Seleção de mídia inválida.',client_id::text,'media');
    end if;
    select * into record_row from catalog_private.records
      where entity=manifest->>'entity' and id=record_id;
    if record_id is not null and (record_row.id is null
      or record_row.revision is distinct from (item->>'revision')::integer) then
      perform catalog_private.fail('O registro mudou em outra sessão. Reabra a edição.',client_id::text,'revision','conflict');
    end if;
    if manifest->>'entity'='exercise' then
      select g.is_active into group_active from public.muscle_groups g where g.id=group_id;
      if group_active is null or (not group_active and group_id is distinct from record_row.group_id) then
        perform catalog_private.fail('Selecione um grupo ativo.',client_id::text,'muscleGroupId');
      end if;
    end if;
    duplicate_key := coalesce(group_id::text,'')||lower(name_value);
    if duplicate_key=any(seen_names) or exists(
      select from catalog_private.records r where r.entity=manifest->>'entity'
        and lower(btrim(r.name))=lower(name_value)
        and (manifest->>'entity'='group' or r.group_id=(item->>'muscleGroupId')::uuid)
        and r.id is distinct from record_id
    ) then
      perform catalog_private.fail('Nome já cadastrado.',client_id::text,'name','duplicate');
    end if;
    seen_names:=array_append(seen_names,duplicate_key);

    old_data := catalog_private.audit_data(manifest->>'entity',record_id);
    if manifest->>'entity'='group' then
      if record_id is null then
        insert into public.muscle_groups(name) values(name_value) returning id into record_id;
      elsif name_value<>record_row.name then
        update public.muscle_groups set name=name_value,revision=revision+1,updated_at=now() where id=record_id;
      end if;
    else
      media_id_value := record_row.media_id;
      if intent='remove' then media_id_value := null;
      elsif intent='replace' then
        select value into upload_row from jsonb_array_elements(manifest->'uploads')
          where value->>'clientId'=client_id::text;
        source_mime := upload_row->>'mimeType';
        select media_format.path_extension,media_format.stored_mime,
          media_format.media_kind,media_format.needs_thumbnail
        into extension_value,stored_mime,stored_kind,needs_thumbnail
        from catalog_private.catalog_upload_format(source_mime) media_format;
        poster := upload_row->'poster';
        thumbnail_name := auth.uid()::text||'/'||operation_id::text||'/'||client_id::text;
        source_path := thumbnail_name||'/original.'||extension_value;
        select (o.metadata->>'size')::bigint into source_size from storage.objects o
        where o.bucket_id='catalog-media' and o.name=source_path
          and o.metadata->>'mimetype'=stored_mime;
        if source_size is null or source_size<>(upload_row->>'size')::bigint then
          perform catalog_private.fail('Envio do arquivo original incompleto.',client_id::text,'media');
        end if;
        thumbnail_path := null;
        poster_size := 0;
        if needs_thumbnail then
          thumbnail_path := thumbnail_name||'/poster.jpg';
          select (o.metadata->>'size')::bigint into poster_size from storage.objects o
          where o.bucket_id='catalog-media' and o.name=thumbnail_path
            and o.metadata->>'mimetype'='image/jpeg';
          if poster_size is null or poster_size<>(poster->>'size')::bigint
            or poster_size>2097152 then
            perform catalog_private.fail('A miniatura JPEG está incompleta.',client_id::text,'media');
          end if;
        end if;
        processed_size := processed_size + source_size + poster_size;
        if processed_size>262144000 then perform catalog_private.fail('O lote processado excede 250 MiB.'); end if;

        insert into public.catalog_media(path,poster_path,name,size,mime_type,media_kind)
        values(source_path,thumbnail_path,upload_row->>'name',source_size,stored_mime,stored_kind)
        returning id into media_id_value;
      end if;

      if record_id is null then
        insert into public.exercises(name,muscle_group_id,media_id)
          values(name_value,group_id,media_id_value) returning id into record_id;
      elsif (name_value,group_id,media_id_value) is distinct from
        (record_row.name,record_row.group_id,record_row.media_id) then
        update public.exercises set name=name_value,muscle_group_id=group_id,media_id=media_id_value,
          revision=revision+1,updated_at=now() where id=record_id;
      end if;
    end if;

    new_data := catalog_private.audit_data(manifest->>'entity',record_id);
    if manifest->>'entity'='exercise' and intent='replace' and record_row.media_id is not null
      and old_data->>'media'=new_data->>'media' then
      new_data := jsonb_set(new_data,'{media}',to_jsonb((new_data->>'media')||' (substituída)'));
    end if;
    perform catalog_private.audit(manifest->>'entity',record_id,old_data,new_data);
    response_value := response_value||jsonb_build_array(jsonb_build_object('clientId',client_id,'id',record_id));
  end loop;

  if exists(select from unnest(upload_ids) uploaded(id) where not exists(
    select from jsonb_array_elements(manifest->'items') i where (i->>'clientId')::uuid=uploaded.id
  )) then perform catalog_private.fail('Arquivo sem registro correspondente.'); end if;
  response_value := jsonb_build_object('items',response_value);
  update public.catalog_operations set result=response_value where id=operation_id;
  return response_value;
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
        'thumbnailMimeType',case when m.poster_path like '%.jpg' or m.poster_path like '%.jpeg' then 'image/jpeg'
          when m.poster_path like '%.webm' then 'video/webm' else null end,
        'hasThumbnail',m.poster_path is not null or m.media_kind='image'
      ) end
    ) order by lower(g.name),lower(e.name),e.id)
      from public.exercises e join public.muscle_groups g on g.id=e.muscle_group_id
      left join public.catalog_media m on m.id=e.media_id where e.is_active and g.is_active),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function public.catalog_command(jsonb) from public, anon, authenticated;
grant execute on function public.catalog_command(jsonb) to authenticated;
revoke all on function public.workout_catalog_read() from public, anon, authenticated;
grant execute on function public.workout_catalog_read() to authenticated;

notify pgrst, 'reload schema';
