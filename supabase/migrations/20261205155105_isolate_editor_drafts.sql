-- Preserve access to published articles while limiting drafts to their authors.
alter policy "Editors can read all articles" on public.articles
  rename to "Editors can read their own articles";

alter policy "Editors can read their own articles" on public.articles
  using (
    author_id = (select auth.uid())
    and (select private.is_active_editor((select auth.uid())))
  );
