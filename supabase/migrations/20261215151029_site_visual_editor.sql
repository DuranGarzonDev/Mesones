create table public.site_content (
  id integer primary key check (id = 1),
  content jsonb not null default '{}' check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 65536),
  updated_at timestamptz not null default now()
);
insert into public.site_content (id) values (1);
alter table public.site_content enable row level security;
revoke all on public.site_content from public, anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant update (content) on public.site_content to authenticated;
create policy "Public reads published content" on public.site_content
  for select to anon, authenticated using (true);
create policy "Administrators publish site content" on public.site_content
  for update to authenticated
  using (exists (select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'))
  with check (exists (select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'));
create trigger site_content_updated_at before update on public.site_content
  for each row execute function public.set_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 8388608, array['image/webp','image/png','image/jpeg']);
create policy "Administrators upload site images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'site-images' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin')
  );
