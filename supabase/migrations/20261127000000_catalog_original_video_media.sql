update storage.buckets
set allowed_mime_types=array['video/webm','image/gif','video/mp4'],
  file_size_limit=52428800
where id='catalog-media';

create function catalog_private.catalog_upload_format(source_mime text)
returns table(path_extension text, stored_mime text, media_kind text, needs_thumbnail boolean)
language sql immutable set search_path='' as $$
  select
    case source_mime
      when 'image/jpeg' then 'webm'
      when 'image/png' then 'webm'
      when 'image/webp' then 'webm'
      when 'image/gif' then 'gif'
      when 'video/mp4' then 'mp4'
      when 'video/webm' then 'webm'
      else null
    end,
    case
      when source_mime in ('image/jpeg','image/png','image/webp') then 'video/webm'
      when source_mime in ('image/gif','video/mp4','video/webm') then source_mime
      else null
    end,
    case
      when source_mime='image/gif' then 'gif'
      when source_mime like 'video/%' then 'video'
      when source_mime in ('image/jpeg','image/png','image/webp') then 'image'
      else null
    end,
    case when source_mime='image/gif' or source_mime like 'video/%' then true else false end;
$$;

revoke all on function catalog_private.catalog_upload_format(text) from public,anon,authenticated;

create or replace function public.catalog_command(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  action text:=p->>'action'; ent text:=p->>'entity'; op_id uuid:=(p->>'operationId')::uuid;
  manifest jsonb; op public.catalog_operations; item jsonb; f jsonb; rid uuid; cid uuid; gid uuid;
  rec catalog_private.records; group_active boolean; nm text; intent text; key_name text; keys_seen text[]:='{}';
  ids_seen uuid[]:='{}'; uids uuid[]:='{}'; total_size bigint:=0; file_size bigint; mime text;
  output_size bigint; thumbnail_size bigint; processed_size bigint:=0; thumb text; stored_extension text; stored_mime text; stored_kind text; stored_path text; needs_thumbnail boolean;
  old_data jsonb; new_data jsonb; media_id_new uuid; path_base text; answer jsonb:='[]'; flag boolean;
begin
  if not public.is_platform_admin() then raise insufficient_privilege; end if;

  perform pg_advisory_xact_lock(183765221);

  if action in ('prepare','commit','upload') then
    if op_id is null then perform catalog_private.fail('Operação inválida.'); end if;
    select * into op from public.catalog_operations where id=op_id for update;
    if found and op.owner_id<>auth.uid() then raise insufficient_privilege; end if;

    if action='prepare' then
      manifest:=p-'action';
      if op.id is not null and op.manifest<>manifest then
        perform catalog_private.fail('O lote mudou. Inicie outra operação.',null,null,'conflict');
      end if;
      if op.result is not null then return jsonb_build_object('result',op.result); end if;
    else
      if op.id is null then perform catalog_private.fail('Operação inexistente.'); end if;
      manifest:=op.manifest;
      if action='commit' and op.result is not null then return op.result; end if;
    end if;

    if op.expires_at<=now() then
      perform catalog_private.fail('O prazo do envio expirou. Salve novamente.',null,null,'expired');
    end if;
    ent:=manifest->>'entity';

    if action='upload' then
      if op.result is not null then perform catalog_private.fail('Operação já finalizada.'); end if;
      select value into f from jsonb_array_elements(manifest->'uploads') where value->>'clientId'=p->>'clientId';
      if f is null then perform catalog_private.fail('Arquivo fora do manifesto.'); end if;
      return f||jsonb_build_object('path',auth.uid()::text||'/'||op_id::text||'/'||(f->>'clientId'));
    end if;

    if ent is null or ent not in ('group','exercise')
      or jsonb_typeof(manifest->'items') is distinct from 'array'
      or jsonb_typeof(manifest->'uploads') is distinct from 'array' then
      perform catalog_private.fail('Manifesto inválido.');
    end if;
    if jsonb_array_length(manifest->'items') not between 1 and 25
      or jsonb_array_length(manifest->'uploads')>25 then
      perform catalog_private.fail('Use de 1 a 25 registros por lote.');
    end if;

    for f in select value from jsonb_array_elements(manifest->'uploads') loop
      cid:=(f->>'clientId')::uuid; mime:=f->>'mimeType'; file_size:=(f->>'size')::bigint;
      if ent<>'exercise' or cid is null or cid=any(uids)
        or coalesce(length(f->>'name'),0) not between 1 and 255
        or coalesce(f->>'digest','') !~ '^[0-9a-f]{64}$'
        or mime is null or mime not in ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm')
        or file_size is null or file_size not between 1 and
          (case when mime like 'video/%' then 52428800 else 10485760 end) then
        perform catalog_private.fail('Arquivo inválido.',cid::text,'media');
      end if;
      total_size:=total_size+file_size; uids:=array_append(uids,cid);
    end loop;
    if total_size>262144000 then perform catalog_private.fail('O lote excede 250 MiB.'); end if;

    for item in select value from jsonb_array_elements(manifest->'items') loop
      cid:=(item->>'clientId')::uuid; rid:=(item->>'id')::uuid; gid:=(item->>'muscleGroupId')::uuid;
      nm:=btrim(item->>'name'); intent:=coalesce(item->>'mediaIntent','keep');
      if cid is null or exists(
        select from jsonb_array_elements(manifest->'items') x
        where x->>'clientId'=cid::text group by x->>'clientId' having count(*)>1
      ) or rid=any(ids_seen) then
        perform catalog_private.fail('Entrada repetida.',cid::text,'name');
      end if;
      if rid is not null then ids_seen:=array_append(ids_seen,rid); end if;
      if nm is null or length(nm) not between 2 and (case when ent='group' then 80 else 120 end) then
        perform catalog_private.fail('Confira o tamanho do nome.',cid::text,'name');
      end if;
      if intent not in ('keep','remove','replace') or (intent='replace')<>(cid=any(uids))
        or (ent='group' and intent<>'keep') then
        perform catalog_private.fail('Seleção de mídia inválida.',cid::text,'media');
      end if;
      select * into rec from catalog_private.records where entity=ent and id=rid;
      if rid is not null and (rec.id is null or rec.revision is distinct from (item->>'revision')::int) then
        perform catalog_private.fail('O registro mudou em outra sessão. Reabra a edição.',cid::text,'revision','conflict');
      end if;
      if ent='exercise' then
        select is_active into group_active from public.muscle_groups where id=gid;
        if group_active is null or (not group_active and gid is distinct from rec.group_id) then
          perform catalog_private.fail('Selecione um grupo ativo.',cid::text,'muscleGroupId');
        end if;
      end if;
      key_name:=coalesce(gid::text,'')||lower(nm);
      if key_name=any(keys_seen) or exists(
        select from catalog_private.records r where r.entity=ent and lower(btrim(r.name))=lower(nm)
          and (ent='group' or group_id=gid) and id is distinct from rid
      ) then
        perform catalog_private.fail('Nome já cadastrado.',cid::text,'name','duplicate');
      end if;
      keys_seen:=array_append(keys_seen,key_name);
      if action='prepare' then continue; end if;

      old_data:=catalog_private.audit_data(ent,rid);
      if ent='group' then
        if rid is null then insert into public.muscle_groups(name) values(nm) returning id into rid;
        elsif nm<>rec.name then
          update public.muscle_groups set name=nm,revision=revision+1,updated_at=now() where id=rid;
        end if;
      else
        media_id_new:=rec.media_id;
        if intent='remove' then media_id_new:=null;
        elsif intent='replace' then
          select value into f from jsonb_array_elements(manifest->'uploads') where value->>'clientId'=cid::text;
          mime:=f->>'mimeType';
          path_base:=auth.uid()::text||'/'||op_id::text||'/'||cid::text;
          select media_format.path_extension,media_format.stored_mime,
            media_format.media_kind,media_format.needs_thumbnail
          into stored_extension,stored_mime,stored_kind,needs_thumbnail
          from catalog_private.catalog_upload_format(mime) media_format;
          if stored_extension is null then
            perform catalog_private.fail('Arquivo inválido.',cid::text,'media');
          end if;

          stored_path:=path_base||'/original.'||stored_extension;
          select (metadata->>'size')::bigint into output_size from storage.objects
          where bucket_id='catalog-media' and name=stored_path
            and metadata->>'mimetype'=stored_mime;
          if output_size is null or output_size not between 1 and 52428800 then
            perform catalog_private.fail('Envio de mídia incompleto. Tente salvar novamente.',cid::text,'media');
          end if;
          if stored_mime=mime and output_size<>(f->>'size')::bigint then
            perform catalog_private.fail('O arquivo original está incompleto. Tente salvar novamente.',cid::text,'media');
          end if;

          select name into thumb from storage.objects
          where bucket_id='catalog-media' and name=path_base||'/poster.webm'
            and metadata->>'mimetype'='video/webm';
          if needs_thumbnail<>(thumb is not null) then
            perform catalog_private.fail('A prévia WebM ainda não foi gerada.',cid::text,'media');
          end if;
          thumbnail_size:=0;
          if thumb is not null then
            select (metadata->>'size')::bigint into thumbnail_size from storage.objects
            where bucket_id='catalog-media' and name=thumb;
            if thumbnail_size is null or thumbnail_size not between 1 and 2097152 then
              perform catalog_private.fail('A prévia WebM excede o limite permitido.',cid::text,'media');
            end if;
          end if;
          processed_size:=processed_size+output_size+thumbnail_size;
          if processed_size>262144000 then perform catalog_private.fail('O lote processado excede 250 MiB.'); end if;

          insert into public.catalog_media(path,poster_path,name,size,mime_type,media_kind)
          values(
            stored_path,thumb,
            case when stored_kind='image'
              then left(regexp_replace(f->>'name','[.][^.]*$',''),250)||'.webm'
              else left(regexp_replace(f->>'name','[.][^.]*$',''),250)||'.'||stored_extension
            end,
            output_size,stored_mime,stored_kind
          ) returning id into media_id_new;
        end if;
        if rid is null then
          insert into public.exercises(name,muscle_group_id,media_id) values(nm,gid,media_id_new) returning id into rid;
        elsif (nm,gid,media_id_new) is distinct from (rec.name,rec.group_id,rec.media_id) then
          update public.exercises set name=nm,muscle_group_id=gid,media_id=media_id_new,
            revision=revision+1,updated_at=now() where id=rid;
        end if;
      end if;

      new_data:=catalog_private.audit_data(ent,rid);
      if ent='exercise' and intent='replace' and rec.media_id is not null
        and old_data->>'media'=new_data->>'media' then
        new_data:=jsonb_set(new_data,'{media}',to_jsonb((new_data->>'media')||' (substituída)'));
      end if;
      perform catalog_private.audit(ent,rid,old_data,new_data);
      answer:=answer||jsonb_build_array(jsonb_build_object('clientId',cid,'id',rid));
    end loop;

    if exists(
      select from unnest(uids) u where not exists(
        select from jsonb_array_elements(manifest->'items') i where (i->>'clientId')::uuid=u
      )
    ) then perform catalog_private.fail('Arquivo sem registro correspondente.'); end if;

    if action='prepare' then
      insert into public.catalog_operations(id,owner_id,manifest)
      values(op_id,auth.uid(),manifest) on conflict(id) do nothing;
      return jsonb_build_object('result',null);
    end if;
    answer:=jsonb_build_object('items',answer);
    update public.catalog_operations set result=answer where id=op_id;
    return answer;

  elsif action='inline' then
    nm:=btrim(p->>'name'); nm:=upper(left(nm,1))||substr(nm,2);
    if nm is null or length(nm) not between 2 and 80 then
      perform catalog_private.fail('Use entre 2 e 80 caracteres.',null,'name');
    end if;
    select id into rid from public.muscle_groups where lower(btrim(name))=lower(nm);
    if rid is null then
      insert into public.muscle_groups(name) values(nm) returning id into rid;
      perform catalog_private.audit('group',rid,null,catalog_private.audit_data('group',rid));
    elsif not (select is_active from public.muscle_groups where id=rid) then
      perform catalog_private.fail('Já existe um grupo inativo com esse nome.',null,'name');
    end if;
    return public.catalog_read(jsonb_build_object('action','detail','entity','group','id',rid));

  elsif action in ('status','delete') and ent in ('group','exercise') then
    rid:=(p->>'id')::uuid;
    select * into rec from catalog_private.records where entity=ent and id=rid;
    if rec.id is null or rec.revision is distinct from (p->>'revision')::int then
      perform catalog_private.fail('O registro mudou em outra sessão.',null,'revision','conflict');
    end if;
    old_data:=catalog_private.audit_data(ent,rid);
    if action='delete' then
      if not rec.can_delete then perform catalog_private.fail('Este registro está em uso.',null,null,'in_use'); end if;
      if ent='group' then delete from public.muscle_groups where id=rid;
      else delete from public.exercises where id=rid; end if;
      new_data:=null;
    else
      flag:=(p->>'isActive')::boolean;
      if flag is null then perform catalog_private.fail('Status inválido.'); end if;
      if flag=rec.is_active then return '{}'::jsonb; end if;
      if ent='group' then update public.muscle_groups set is_active=flag,updated_at=now(),revision=revision+1 where id=rid;
      else update public.exercises set is_active=flag,updated_at=now(),revision=revision+1 where id=rid; end if;
      new_data:=catalog_private.audit_data(ent,rid);
    end if;
    perform catalog_private.audit(ent,rid,old_data,new_data);
    return '{}'::jsonb;
  end if;
  perform catalog_private.fail('Comando inválido.');
  return null;
end $$;

create or replace function catalog_private.require_verified_media() returns trigger
language plpgsql set search_path='' as $$
declare
  expected_hash text;
  source_mime text;
  stored_mime text;
  stored_extension text;
  stored_kind text;
  expected_path text;
  expected_thumbnail text;
  needs_thumbnail boolean;
  migrated boolean;
begin
  migrated:=new.path ~ '^media-webm/[0-9a-f-]{36}/original[.]webm$';

  if migrated then
    if auth.role() is distinct from 'service_role' then
      perform catalog_private.fail('A migração WebM requer acesso de serviço.');
    end if;
    expected_hash:=(
      select v.source_digest
      from public.catalog_verified_uploads v
      where v.path=new.path
    );
    expected_path:=new.path;
    expected_thumbnail:=regexp_replace(new.path,'original[.]webm$','poster.webm');
    stored_mime:='video/webm';
    stored_kind:=new.media_kind;
    needs_thumbnail:=new.media_kind in ('gif','video');
  else
    select f->>'digest',f->>'mimeType' into expected_hash,source_mime
    from public.catalog_operations op,
      lateral jsonb_array_elements(op.manifest->'uploads') f
    where op.id::text=split_part(new.path,'/',2)
      and op.owner_id::text=split_part(new.path,'/',1)
      and f->>'clientId'=split_part(new.path,'/',3);

    select media_format.path_extension,media_format.stored_mime,
      media_format.media_kind,media_format.needs_thumbnail
    into stored_extension,stored_mime,stored_kind,needs_thumbnail
    from catalog_private.catalog_upload_format(source_mime) media_format;

    expected_path:=split_part(new.path,'/',1)||'/'||
      split_part(new.path,'/',2)||'/'||
      split_part(new.path,'/',3)||'/original.'||stored_extension;
    expected_thumbnail:=split_part(new.path,'/',1)||'/'||
      split_part(new.path,'/',2)||'/'||
      split_part(new.path,'/',3)||'/poster.webm';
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
        and (
          migrated
          or not needs_thumbnail
          or v.digest=expected_hash
        )
    ) then
    perform catalog_private.fail('A mídia ainda não foi verificada.',split_part(new.path,'/',3),'media');
  end if;

  if needs_thumbnail and (
    new.poster_path<>expected_thumbnail
    or not exists(
      select from public.catalog_verified_uploads v
      join storage.objects o on o.id=v.object_id
      where v.path=new.poster_path and o.name=v.path and o.bucket_id='catalog-media'
        and v.source_digest=expected_hash and v.digest ~ '^[0-9a-f]{64}$'
        and o.metadata->>'mimetype'='video/webm'
    )
  ) then
    perform catalog_private.fail('A prévia WebM ainda não foi verificada.',split_part(new.path,'/',3),'media');
  end if;

  return new;
end $$;

drop trigger if exists catalog_media_verified on public.catalog_media;
create trigger catalog_media_verified before insert or update on public.catalog_media
for each row execute function catalog_private.require_verified_media();

create or replace function public.workout_catalog_read()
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
          'mimeType', m.mime_type,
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

create or replace function public.workout_detail_read(p_workout_id uuid)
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
            'mimeType', m.mime_type,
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

notify pgrst,'reload schema';
