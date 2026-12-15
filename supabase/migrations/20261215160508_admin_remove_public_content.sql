drop policy "Editors can delete their articles" on public.articles;

grant delete on public.articles, public.event_photos to authenticated;

create policy "Admins can delete published articles" on public.articles
for delete to authenticated
using (status = 'published' and exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
));

create policy "Admins can delete gallery entries" on public.event_photos
for delete to authenticated
using (exists (
  select 1 from public.editor_profiles where id = (select auth.uid()) and active and role = 'admin'
));
