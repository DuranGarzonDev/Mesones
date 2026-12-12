alter type public.article_status add value if not exists 'pending';
alter type public.article_status add value if not exists 'rejected';

alter table public.articles
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column reviewed_at timestamptz,
  add column review_note text check (char_length(review_note) <= 500);

create index articles_review_queue_idx on public.articles (status, updated_at desc);

create policy "Approvers can read submitted articles"
on public.articles for select to authenticated
using ((status::text = 'pending' or reviewed_by = (select auth.uid())) and exists (
  select 1 from public.editor_profiles
  where id = (select auth.uid()) and active and role = 'admin'
));

alter policy "Editors can create their articles" on public.articles
with check (
  author_id = (select auth.uid())
  and (select private.is_active_editor((select auth.uid())))
  and status::text in ('draft','pending')
  and published_at is null and reviewed_by is null and reviewed_at is null and review_note is null
  and image_url is null
  and (image_path is null or split_part(image_path, '/', 1) = (select auth.uid())::text)
);

alter policy "Editors can update their articles" on public.articles
using (
  author_id = (select auth.uid()) and status::text in ('draft','rejected')
  and (select private.is_active_editor((select auth.uid())))
)
with check (
  author_id = (select auth.uid()) and status::text in ('draft','pending')
  and (select private.is_active_editor((select auth.uid())))
);

create policy "Approvers can decide other submissions"
on public.articles for update to authenticated
using (status::text = 'pending' and author_id <> (select auth.uid()) and exists (
  select 1 from public.editor_profiles
  where id = (select auth.uid()) and active and role = 'admin'
))
with check (status::text in ('published','rejected') and author_id <> (select auth.uid()) and exists (
  select 1 from public.editor_profiles
  where id = (select auth.uid()) and active and role = 'admin'
));

revoke delete on public.articles from authenticated;
revoke select on public.articles from anon;
grant select (id, title, excerpt, content, category, author_name, published_at, image_url, image_path, featured, status)
on public.articles to anon;

create function private.enforce_article_review()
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

create trigger enforce_article_review
before update on public.articles for each row execute function private.enforce_article_review();

create index articles_cover_path_idx on public.articles (image_path) where image_path is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('article-covers', 'article-covers', false, 8388608, array['image/webp']);

create policy "Editors can upload private article covers" on storage.objects
for insert to authenticated with check (
  bucket_id = 'article-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active_editor((select auth.uid())))
);

create policy "Readable articles grant cover access" on storage.objects
for select to anon, authenticated using (
  bucket_id = 'article-covers' and exists (
    select 1 from public.articles where image_path = storage.objects.name
  )
);

create policy "Editors can clean up unlinked private covers" on storage.objects
for select to authenticated using (
  bucket_id = 'article-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active_editor((select auth.uid())))
);

create policy "Editors can remove unlinked private covers" on storage.objects
for delete to authenticated using (
  bucket_id = 'article-covers' and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active_editor((select auth.uid())))
  and not exists (select 1 from public.articles where image_path = storage.objects.name)
);

-- Existing public images remain readable, but fresh article uploads use the private bucket.
drop policy "Editors can upload to their folder" on storage.objects;
drop policy "Editors can delete from their folder" on storage.objects;
