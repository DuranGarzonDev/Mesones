-- Editors can upload; only the existing active admin role can edit gallery entries.
alter table public.event_photos
  alter column event_date drop not null,
  add column updated_at timestamptz not null default now();

create trigger event_photos_updated_at before update on public.event_photos
for each row execute function public.set_updated_at();

grant select (updated_at) on public.event_photos to anon, authenticated;
grant update (event_name, event_date, caption, object_path) on public.event_photos to authenticated;

create policy "Admins can edit gallery entries" on public.event_photos
for update to authenticated
using (exists (select 1 from public.editor_profiles
  where id = (select auth.uid()) and active and role = 'admin'))
with check (exists (select 1 from public.editor_profiles
  where id = (select auth.uid()) and active and role = 'admin'));

create policy "Admins can read gallery objects for maintenance" on storage.objects
for select to authenticated using (bucket_id = 'event-photos' and exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
));

create policy "Admins can clean up unreferenced gallery objects" on storage.objects
for delete to authenticated using (
  bucket_id = 'event-photos'
  and exists (select 1 from public.editor_profiles
    where id = (select auth.uid()) and active and role = 'admin')
  and not exists (select 1 from public.event_photos where object_path = storage.objects.name)
);

-- Keep original authorship and avoid inventing a capture date for the school photo.
with owner as (
  select id from public.editor_profiles where active and role = 'admin'
  order by created_at, id limit 1
)
insert into public.event_photos (id, event_name, event_date, caption, object_path, uploader_id)
select photos.id, photos.event_name, photos.event_date, photos.caption, photos.object_path, owner.id
from owner cross join (values
  ('e5202621-2000-4000-8000-000000000001'::uuid, 'Estudiantes de Los Mesones', null::date,
   'Fotografía institucional de archivo, parte de la portada del periódico.', 'archive/archivo-estudiantes'),
  ('e5202621-2000-4000-8000-000000000002'::uuid, 'San Pablo, Teorama', '2017-01-07'::date,
   'Parque principal e iglesia del corregimiento. Foto de M. Andres, publicada con CC0 en Wikimedia Commons.', 'archive/territorio-san-pablo')
) as photos(id, event_name, event_date, caption, object_path)
on conflict (id) do nothing;
