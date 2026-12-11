-- Read-only security & schema verification smoke checks for CMS M4.
do $$
declare
  col_count integer;
begin
  select count(*) into col_count
  from information_schema.columns
  where table_schema = 'public'
    and table_name in ('projects', 'articles')
    and column_name in ('translations', 'translation_meta', 'translations_updated_at');

  if col_count <> 6 then
    raise exception 'Missing CMS M4 columns (found %, expected 6)', col_count;
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgname in ('projects_sync_translations', 'articles_sync_translations')
  ) then
    raise exception 'Missing CMS M4 translation sync triggers';
  end if;
end $$;
