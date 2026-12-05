create table public.event_photos (
  id uuid primary key default gen_random_uuid(),
  event_name text not null check (char_length(btrim(event_name)) between 2 and 90),
  event_date date not null,
  caption text not null default '' check (char_length(caption) <= 180),
  object_path text not null unique,
  uploader_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index event_photos_feed_idx on public.event_photos (event_date desc, created_at desc, id desc);
alter table public.event_photos enable row level security;
revoke all on public.event_photos from public, anon, authenticated;
grant select (id, event_name, event_date, caption, object_path, created_at)
on public.event_photos to anon, authenticated;
grant insert (event_name, event_date, caption, object_path) on public.event_photos to authenticated;

create policy "Anyone can view gallery photos" on public.event_photos
for select to anon, authenticated using (true);

create policy "Editors can add their gallery photos" on public.event_photos
for insert to authenticated with check (
  uploader_id = (select auth.uid())
  and (select private.is_active_editor((select auth.uid())))
  and split_part(object_path, '/', 1) = (select auth.uid())::text
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', true, 8388608, array['image/webp']);

create policy "Editors can upload gallery photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'event-photos'
  and (select private.is_active_editor((select auth.uid())))
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Editors can read their gallery objects" on storage.objects
for select to authenticated using (
  bucket_id = 'event-photos'
  and (select private.is_active_editor((select auth.uid())))
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Editors can clean up unlisted gallery uploads" on storage.objects
for delete to authenticated using (
  bucket_id = 'event-photos'
  and (select private.is_active_editor((select auth.uid())))
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (select 1 from public.event_photos where object_path = storage.objects.name)
);
