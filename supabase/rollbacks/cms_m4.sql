-- Rollback for CMS M4 multilingual columns and helpers (preserves all base project/article rows).
begin;

drop trigger if exists projects_sync_translations on public.projects;
drop trigger if exists articles_sync_translations on public.articles;

alter table public.projects
  drop constraint if exists projects_translations_shape_check,
  drop constraint if exists projects_translation_meta_shape_check,
  drop column if exists translations,
  drop column if exists translation_meta,
  drop column if exists translations_updated_at;

alter table public.articles
  drop constraint if exists articles_translations_shape_check,
  drop constraint if exists articles_translation_meta_shape_check,
  drop column if exists translations,
  drop column if exists translation_meta,
  drop column if exists translations_updated_at;

drop schema if exists cms_private cascade;

commit;
