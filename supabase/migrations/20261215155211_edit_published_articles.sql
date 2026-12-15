create policy "Admins can read published articles for editing"
on public.articles for select to authenticated
using (status = 'published' and exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
));

create policy "Admins can edit published articles"
on public.articles for update to authenticated
using (status = 'published' and exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
))
with check (status = 'published' and exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
));

create or replace function private.enforce_article_review()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if new.author_id <> old.author_id or new.id <> old.id
    or new.author_name <> old.author_name or new.created_at <> old.created_at
    or new.featured <> old.featured then
    raise exception 'Los datos de autoría y portada editorial son inmutables';
  end if;

  if old.status = 'published' then
    if not exists (select 1 from public.editor_profiles
      where id = auth.uid() and active and role = 'admin') then
      raise exception 'Solo un administrador puede editar noticias publicadas';
    end if;
    if new.status is distinct from old.status or new.published_at is distinct from old.published_at
      or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at
      or new.review_note is distinct from old.review_note then
      raise exception 'No puedes cambiar la aprobación ni la fecha de publicación';
    end if;
    if new.image_path is distinct from old.image_path and
      (new.image_path is null or split_part(new.image_path, '/', 1) <> auth.uid()::text or new.image_url is not null) then
      raise exception 'Usa una portada nueva del almacenamiento privado';
    end if;
    if new.image_url is distinct from old.image_url and new.image_path is not distinct from old.image_path then
      raise exception 'La URL de portada no se puede cambiar directamente';
    end if;
    return new;
  end if;

  if old.status::text = 'pending' then
    if new.title <> old.title or new.excerpt <> old.excerpt or new.content <> old.content
      or new.category <> old.category or new.image_url is distinct from old.image_url
      or new.image_path is distinct from old.image_path then
      raise exception 'La revisión no puede cambiar el contenido enviado';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    if new.status::text = 'published' then
      new.published_at := greatest(new.published_at, now());
      new.review_note := null;
    else
      new.published_at := null;
      new.review_note := nullif(btrim(new.review_note), '');
      if new.review_note is null then raise exception 'Indica el motivo del rechazo'; end if;
    end if;
  else
    if new.image_path is distinct from old.image_path
      and new.image_path is not null and split_part(new.image_path, '/', 1) <> auth.uid()::text then
      raise exception 'La portada debe pertenecer al proponente';
    end if;
    if new.image_url is distinct from old.image_url and new.image_url is not null then
      raise exception 'Usa el almacenamiento privado para las portadas nuevas';
    end if;
    new.published_at := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
  end if;
  return new;
end;
$$;
