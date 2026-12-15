alter table public.articles
  drop constraint articles_category_check,
  add constraint articles_category_check
    check (category in ('institucional', 'academico', 'eventos', 'logros', 'comunidad', 'estudiantil'));
