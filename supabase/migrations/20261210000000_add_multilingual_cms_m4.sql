-- CMS M4: Non-destructive multilingual JSONB schema for projects and articles.
-- Preserves all existing records, Chinese base columns, RLS/MFA boundaries,
-- analytics, media, and distribution tables.
begin;

create schema if not exists cms_private;
revoke all on schema cms_private from public, anon, authenticated;
grant usage on schema cms_private to authenticated;

alter table public.projects
  add column if not exists translations jsonb not null default '{}'::jsonb,
  add column if not exists translation_meta jsonb not null default '{}'::jsonb,
  add column if not exists translations_updated_at timestamptz;

alter table public.articles
  add column if not exists translations jsonb not null default '{}'::jsonb,
  add column if not exists translation_meta jsonb not null default '{}'::jsonb,
  add column if not exists translations_updated_at timestamptz;

create or replace function cms_private.assert_text(val jsonb, max_len integer, label text)
returns void language plpgsql immutable set search_path = '' as $$
declare
  txt text;
begin
  if jsonb_typeof(val) is distinct from 'string' then
    raise exception '% must be a string', label using errcode = '22023';
  end if;
  txt := val #>> '{}';
  if char_length(txt) > max_len then
    raise exception '% exceeds maximum length of %', label, max_len using errcode = '22023';
  end if;
end $$;

create or replace function cms_private.assert_string_array(val jsonb, max_items integer, max_len integer, label text)
returns void language plpgsql immutable set search_path = '' as $$
declare
  item jsonb;
  idx integer := 0;
begin
  if jsonb_typeof(val) is distinct from 'array' or jsonb_array_length(val) > max_items then
    raise exception '% must be an array of at most % items', label, max_items using errcode = '22023';
  end if;
  for item in select * from jsonb_array_elements(val) loop
    idx := idx + 1;
    perform cms_private.assert_text(item, max_len, format('%s[%s]', label, idx));
  end loop;
end $$;

create or replace function cms_private.validate_project_translation(lang text, payload jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  allowed constant text[] := array[
    'title', 'subtitle', 'tagline', 'category_label', 'description',
    'overview', 'features', 'development_notes', 'challenges_solutions'
  ];
  item jsonb;
  idx integer := 0;
begin
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'projects.translations.% must be an object', lang using errcode = '22023';
  end if;
  if payload - allowed <> '{}'::jsonb then
    raise exception 'projects.translations.% contains unsupported fields', lang using errcode = '22023';
  end if;
  if payload ? 'title' then perform cms_private.assert_text(payload->'title', 200, lang || '.title'); end if;
  if payload ? 'subtitle' then perform cms_private.assert_text(payload->'subtitle', 500, lang || '.subtitle'); end if;
  if payload ? 'tagline' then perform cms_private.assert_text(payload->'tagline', 500, lang || '.tagline'); end if;
  if payload ? 'category_label' then perform cms_private.assert_text(payload->'category_label', 100, lang || '.category_label'); end if;
  if payload ? 'description' then perform cms_private.assert_text(payload->'description', 10000, lang || '.description'); end if;
  if payload ? 'overview' then perform cms_private.assert_text(payload->'overview', 50000, lang || '.overview'); end if;
  if payload ? 'development_notes' then perform cms_private.assert_text(payload->'development_notes', 50000, lang || '.development_notes'); end if;
  if payload ? 'features' then perform cms_private.assert_string_array(payload->'features', 100, 5000, lang || '.features'); end if;
  if payload ? 'challenges_solutions' then
    if jsonb_typeof(payload->'challenges_solutions') is distinct from 'array'
      or jsonb_array_length(payload->'challenges_solutions') > 100
    then
      raise exception '% challenges_solutions must be an array of at most 100 items', lang using errcode = '22023';
    end if;
    for item in select * from jsonb_array_elements(payload->'challenges_solutions') loop
      idx := idx + 1;
      if jsonb_typeof(item) is distinct from 'object'
        or not (item ?& array['challenge', 'solution'])
        or (item - array['challenge', 'solution']) <> '{}'::jsonb
      then
        raise exception '%.challenges_solutions[%] must contain challenge and solution strings', lang, idx using errcode = '22023';
      end if;
      perform cms_private.assert_text(item->'challenge', 5000, format('%s.challenges_solutions[%s].challenge', lang, idx));
      perform cms_private.assert_text(item->'solution', 10000, format('%s.challenges_solutions[%s].solution', lang, idx));
    end loop;
  end if;
end $$;

create or replace function cms_private.validate_article_translation(lang text, payload jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  allowed constant text[] := array['title', 'subtitle', 'excerpt', 'category', 'tags', 'content'];
  content_obj jsonb;
  sec jsonb;
  row_item jsonb;
  idx integer := 0;
  row_idx integer := 0;
begin
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'articles.translations.% must be an object', lang using errcode = '22023';
  end if;
  if payload - allowed <> '{}'::jsonb then
    raise exception 'articles.translations.% contains unsupported fields', lang using errcode = '22023';
  end if;
  if payload ? 'title' then perform cms_private.assert_text(payload->'title', 200, lang || '.title'); end if;
  if payload ? 'subtitle' then perform cms_private.assert_text(payload->'subtitle', 500, lang || '.subtitle'); end if;
  if payload ? 'excerpt' then perform cms_private.assert_text(payload->'excerpt', 5000, lang || '.excerpt'); end if;
  if payload ? 'category' then perform cms_private.assert_text(payload->'category', 100, lang || '.category'); end if;
  if payload ? 'tags' then perform cms_private.assert_string_array(payload->'tags', 100, 100, lang || '.tags'); end if;
  if payload ? 'content' then
    content_obj := payload->'content';
    if jsonb_typeof(content_obj) is distinct from 'object'
      or (content_obj - array['lead', 'sections']) <> '{}'::jsonb
    then
      raise exception '%.content must be an object with lead/sections', lang using errcode = '22023';
    end if;
    if content_obj ? 'lead' then
      perform cms_private.assert_text(content_obj->'lead', 50000, lang || '.content.lead');
    end if;
    if content_obj ? 'sections' then
      if jsonb_typeof(content_obj->'sections') is distinct from 'array'
        or jsonb_array_length(content_obj->'sections') > 200
      then
        raise exception '%.content.sections must be an array of at most 200 items', lang using errcode = '22023';
      end if;
      for sec in select * from jsonb_array_elements(content_obj->'sections') loop
        idx := idx + 1;
        if jsonb_typeof(sec) is distinct from 'object'
          or (sec - array['heading', 'body', 'quote', 'code', 'table', 'callout']) <> '{}'::jsonb
        then
          raise exception '%.content.sections[%] has unsupported structure', lang, idx using errcode = '22023';
        end if;
        if sec ? 'heading' then perform cms_private.assert_text(sec->'heading', 500, format('%s.content.sections[%s].heading', lang, idx)); end if;
        if sec ? 'body' then
          perform cms_private.assert_string_array(sec->'body', 100, 50000, format('%s.content.sections[%s].body', lang, idx));
        else
          raise exception '%.content.sections[%] requires body array', lang, idx using errcode = '22023';
        end if;
        if sec ? 'quote' then perform cms_private.assert_text(sec->'quote', 50000, format('%s.content.sections[%s].quote', lang, idx)); end if;
        if sec ? 'code' then
          if jsonb_typeof(sec->'code') is distinct from 'object'
            or not ((sec->'code') ?& array['language', 'snippet'])
            or ((sec->'code') - array['language', 'filename', 'snippet']) <> '{}'::jsonb
          then
            raise exception '%.content.sections[%].code is invalid', lang, idx using errcode = '22023';
          end if;
          perform cms_private.assert_text(sec->'code'->'language', 100, format('%s.content.sections[%s].code.language', lang, idx));
          perform cms_private.assert_text(sec->'code'->'snippet', 100000, format('%s.content.sections[%s].code.snippet', lang, idx));
          if (sec->'code') ? 'filename' then
            perform cms_private.assert_text(sec->'code'->'filename', 300, format('%s.content.sections[%s].code.filename', lang, idx));
          end if;
        end if;
        if sec ? 'table' then
          if jsonb_typeof(sec->'table') is distinct from 'object'
            or not ((sec->'table') ?& array['headers', 'rows'])
            or ((sec->'table') - array['headers', 'rows']) <> '{}'::jsonb
            or jsonb_typeof(sec->'table'->'rows') is distinct from 'array'
            or jsonb_array_length(sec->'table'->'rows') > 200
          then
            raise exception '%.content.sections[%].table is invalid', lang, idx using errcode = '22023';
          end if;
          perform cms_private.assert_string_array(sec->'table'->'headers', 50, 500, format('%s.content.sections[%s].table.headers', lang, idx));
          row_idx := 0;
          for row_item in select * from jsonb_array_elements(sec->'table'->'rows') loop
            row_idx := row_idx + 1;
            perform cms_private.assert_string_array(row_item, 50, 10000, format('%s.content.sections[%s].table.rows[%s]', lang, idx, row_idx));
          end loop;
        end if;
        if sec ? 'callout' then
          if jsonb_typeof(sec->'callout') is distinct from 'object'
            or not ((sec->'callout') ?& array['type', 'text'])
            or ((sec->'callout') - array['type', 'text']) <> '{}'::jsonb
            or (sec->'callout'->>'type') not in ('note', 'tip', 'warning')
          then
            raise exception '%.content.sections[%].callout is invalid', lang, idx using errcode = '22023';
          end if;
          perform cms_private.assert_text(sec->'callout'->'text', 50000, format('%s.content.sections[%s].callout.text', lang, idx));
        end if;
      end loop;
    end if;
  end if;
end $$;

create or replace function cms_private.project_lang_status(
  p_title text, p_subtitle text, p_tagline text, p_description text,
  p_overview text, p_development_notes text, p_features jsonb
) returns text language sql immutable set search_path = '' as $$
  select case
    when btrim(coalesce(p_title, '')) = ''
      and btrim(coalesce(p_subtitle, '')) = ''
      and btrim(coalesce(p_tagline, '')) = ''
      and btrim(coalesce(p_description, '')) = ''
      and btrim(coalesce(p_overview, '')) = ''
      and btrim(coalesce(p_development_notes, '')) = ''
      and not exists (
        select 1 from jsonb_array_elements_text(coalesce(p_features, '[]'::jsonb)) f
        where btrim(f) <> ''
      )
    then 'missing'
    when btrim(coalesce(p_title, '')) <> ''
      and btrim(coalesce(p_subtitle, '')) <> ''
      and btrim(coalesce(p_tagline, '')) <> ''
      and btrim(coalesce(p_description, '')) <> ''
      and btrim(coalesce(p_overview, '')) <> ''
      and btrim(coalesce(p_development_notes, '')) <> ''
      and exists (
        select 1 from jsonb_array_elements_text(coalesce(p_features, '[]'::jsonb)) f
        where btrim(f) <> ''
      )
    then 'complete'
    else 'incomplete'
  end;
$$;

create or replace function cms_private.article_lang_status(
  p_title text, p_subtitle text, p_category text, p_excerpt text, p_tags jsonb, p_content jsonb
) returns text language sql immutable set search_path = '' as $$
  select case
    when btrim(coalesce(p_title, '')) = ''
      and btrim(coalesce(p_subtitle, '')) = ''
      and btrim(coalesce(p_category, '')) = ''
      and btrim(coalesce(p_excerpt, '')) = ''
      and not exists (
        select 1 from jsonb_array_elements_text(coalesce(p_tags, '[]'::jsonb)) t
        where btrim(t) <> ''
      )
      and btrim(coalesce(p_content->>'lead', '')) = ''
      and not exists (
        select 1 from jsonb_array_elements(coalesce(p_content->'sections', '[]'::jsonb)) s
        where btrim(coalesce(s->>'heading', '')) <> ''
          or btrim(coalesce(s->>'quote', '')) <> ''
          or btrim(coalesce(s->'code'->>'snippet', '')) <> ''
          or btrim(coalesce(s->'callout'->>'text', '')) <> ''
          or exists (
            select 1 from jsonb_array_elements_text(coalesce(s->'body', '[]'::jsonb)) b
            where btrim(b) <> ''
          )
          or jsonb_array_length(coalesce(s->'table'->'rows', '[]'::jsonb)) > 0
      )
    then 'missing'
    when btrim(coalesce(p_title, '')) <> ''
      and btrim(coalesce(p_subtitle, '')) <> ''
      and btrim(coalesce(p_category, '')) <> ''
      and btrim(coalesce(p_excerpt, '')) <> ''
      and exists (
        select 1 from jsonb_array_elements_text(coalesce(p_tags, '[]'::jsonb)) t
        where btrim(t) <> ''
      )
      and btrim(coalesce(p_content->>'lead', '')) <> ''
      and exists (
        select 1 from jsonb_array_elements(coalesce(p_content->'sections', '[]'::jsonb)) s
        where btrim(coalesce(s->>'quote', '')) <> ''
          or btrim(coalesce(s->'code'->>'snippet', '')) <> ''
          or btrim(coalesce(s->'callout'->>'text', '')) <> ''
          or exists (
            select 1 from jsonb_array_elements_text(coalesce(s->'body', '[]'::jsonb)) b
            where btrim(b) <> ''
          )
          or jsonb_array_length(coalesce(s->'table'->'rows', '[]'::jsonb)) > 0
      )
    then 'complete'
    else 'incomplete'
  end;
$$;

create or replace function cms_private.build_lang_meta(
  lang_status text,
  changed boolean,
  previous_meta jsonb,
  fallback_ts timestamptz
) returns jsonb language sql volatile set search_path = '' as $$
  select jsonb_build_object(
    'status', lang_status,
    'updated_at', case
      when lang_status = 'missing' then null
      when changed then to_jsonb(clock_timestamp())
      when previous_meta ? 'updated_at' and previous_meta->>'updated_at' is not null then previous_meta->'updated_at'
      else to_jsonb(coalesce(fallback_ts, clock_timestamp()))
    end,
    'verified_at', case
      when lang_status <> 'complete' then null
      when changed then to_jsonb(clock_timestamp())
      when previous_meta ? 'verified_at' and previous_meta->>'verified_at' is not null then previous_meta->'verified_at'
      else to_jsonb(coalesce(fallback_ts, clock_timestamp()))
    end
  );
$$;

create or replace function cms_private.sync_project_translations()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  lang text;
  zh_status text;
  zh_changed boolean;
  lang_obj jsonb;
  lang_status text;
  lang_changed boolean;
  meta jsonb := '{}'::jsonb;
begin
  if new.translations is null then
    new.translations := '{}'::jsonb;
  end if;
  if jsonb_typeof(new.translations) is distinct from 'object'
    or octet_length(new.translations::text) > 1048576
    or (new.translations - array['en', 'ja']) <> '{}'::jsonb
  then
    raise exception 'Invalid projects.translations payload' using errcode = '22023';
  end if;

  foreach lang in array array['en', 'ja'] loop
    if new.translations ? lang then
      perform cms_private.validate_project_translation(lang, new.translations->lang);
    end if;
  end loop;

  zh_status := cms_private.project_lang_status(
    new.title, new.subtitle, new.tagline, new.description,
    new.overview, new.development_notes, to_jsonb(coalesce(new.features, '{}'::text[]))
  );
  zh_changed := tg_op = 'INSERT' or (
    (new.title, new.subtitle, new.tagline, new.category_label, new.description, new.overview, new.development_notes, new.features, new.challenges_solutions)
    is distinct from
    (old.title, old.subtitle, old.tagline, old.category_label, old.description, old.overview, old.development_notes, old.features, old.challenges_solutions)
  );
  meta := jsonb_build_object('zh', cms_private.build_lang_meta(
    zh_status, zh_changed,
    case when tg_op = 'UPDATE' then old.translation_meta->'zh' else null end,
    coalesce(new.updated_at, new.created_at)
  ));

  foreach lang in array array['en', 'ja'] loop
    lang_obj := coalesce(new.translations->lang, '{}'::jsonb);
    lang_status := cms_private.project_lang_status(
      lang_obj->>'title', lang_obj->>'subtitle', lang_obj->>'tagline', lang_obj->>'description',
      lang_obj->>'overview', lang_obj->>'development_notes', lang_obj->'features'
    );
    lang_changed := (tg_op = 'INSERT' and new.translations ? lang)
      or (tg_op = 'UPDATE' and (new.translations->lang) is distinct from (old.translations->lang));
    meta := meta || jsonb_build_object(lang, cms_private.build_lang_meta(
      lang_status, lang_changed,
      case when tg_op = 'UPDATE' then old.translation_meta->lang else null end,
      coalesce(new.translations_updated_at, new.updated_at)
    ));
  end loop;

  new.translation_meta := meta;
  if new.translations = '{}'::jsonb then
    new.translations_updated_at := null;
  elsif tg_op = 'INSERT' or new.translations is distinct from old.translations then
    new.translations_updated_at := clock_timestamp();
  else
    new.translations_updated_at := coalesce(old.translations_updated_at, new.updated_at, clock_timestamp());
  end if;
  return new;
end $$;

create or replace function cms_private.sync_article_translations()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  lang text;
  zh_status text;
  zh_changed boolean;
  lang_obj jsonb;
  lang_status text;
  lang_changed boolean;
  meta jsonb := '{}'::jsonb;
begin
  if new.translations is null then
    new.translations := '{}'::jsonb;
  end if;
  if jsonb_typeof(new.translations) is distinct from 'object'
    or octet_length(new.translations::text) > 1048576
    or (new.translations - array['en', 'ja']) <> '{}'::jsonb
  then
    raise exception 'Invalid articles.translations payload' using errcode = '22023';
  end if;

  foreach lang in array array['en', 'ja'] loop
    if new.translations ? lang then
      perform cms_private.validate_article_translation(lang, new.translations->lang);
    end if;
  end loop;

  zh_status := cms_private.article_lang_status(
    new.title, new.subtitle, new.category, new.excerpt,
    to_jsonb(coalesce(new.tags, '{}'::text[])), new.content
  );
  zh_changed := tg_op = 'INSERT' or (
    (new.title, new.subtitle, new.category, new.excerpt, new.tags, new.content)
    is distinct from
    (old.title, old.subtitle, old.category, old.excerpt, old.tags, old.content)
  );
  meta := jsonb_build_object('zh', cms_private.build_lang_meta(
    zh_status, zh_changed,
    case when tg_op = 'UPDATE' then old.translation_meta->'zh' else null end,
    coalesce(new.updated_at, new.created_at)
  ));

  foreach lang in array array['en', 'ja'] loop
    lang_obj := coalesce(new.translations->lang, '{}'::jsonb);
    lang_status := cms_private.article_lang_status(
      lang_obj->>'title', lang_obj->>'subtitle', lang_obj->>'category', lang_obj->>'excerpt',
      lang_obj->'tags', lang_obj->'content'
    );
    lang_changed := (tg_op = 'INSERT' and new.translations ? lang)
      or (tg_op = 'UPDATE' and (new.translations->lang) is distinct from (old.translations->lang));
    meta := meta || jsonb_build_object(lang, cms_private.build_lang_meta(
      lang_status, lang_changed,
      case when tg_op = 'UPDATE' then old.translation_meta->lang else null end,
      coalesce(new.translations_updated_at, new.updated_at)
    ));
  end loop;

  new.translation_meta := meta;
  if new.translations = '{}'::jsonb then
    new.translations_updated_at := null;
  elsif tg_op = 'INSERT' or new.translations is distinct from old.translations then
    new.translations_updated_at := clock_timestamp();
  else
    new.translations_updated_at := coalesce(old.translations_updated_at, new.updated_at, clock_timestamp());
  end if;
  return new;
end $$;

alter table public.projects drop constraint if exists projects_translations_shape_check;
alter table public.projects add constraint projects_translations_shape_check check (
  jsonb_typeof(translations) = 'object'
  and octet_length(translations::text) <= 1048576
  and (translations - array['en', 'ja']) = '{}'::jsonb
);
alter table public.projects drop constraint if exists projects_translation_meta_shape_check;
alter table public.projects add constraint projects_translation_meta_shape_check check (
  jsonb_typeof(translation_meta) = 'object'
  and (translation_meta - array['zh', 'en', 'ja']) = '{}'::jsonb
);

alter table public.articles drop constraint if exists articles_translations_shape_check;
alter table public.articles add constraint articles_translations_shape_check check (
  jsonb_typeof(translations) = 'object'
  and octet_length(translations::text) <= 1048576
  and (translations - array['en', 'ja']) = '{}'::jsonb
);
alter table public.articles drop constraint if exists articles_translation_meta_shape_check;
alter table public.articles add constraint articles_translation_meta_shape_check check (
  jsonb_typeof(translation_meta) = 'object'
  and (translation_meta - array['zh', 'en', 'ja']) = '{}'::jsonb
);

revoke all on function
  cms_private.assert_text(jsonb, integer, text),
  cms_private.assert_string_array(jsonb, integer, integer, text),
  cms_private.validate_project_translation(text, jsonb),
  cms_private.validate_article_translation(text, jsonb),
  cms_private.project_lang_status(text, text, text, text, text, text, jsonb),
  cms_private.article_lang_status(text, text, text, text, jsonb, jsonb),
  cms_private.build_lang_meta(text, boolean, jsonb, timestamptz)
from public, anon;
grant execute on function
  cms_private.assert_text(jsonb, integer, text),
  cms_private.assert_string_array(jsonb, integer, integer, text),
  cms_private.validate_project_translation(text, jsonb),
  cms_private.validate_article_translation(text, jsonb),
  cms_private.project_lang_status(text, text, text, text, text, text, jsonb),
  cms_private.article_lang_status(text, text, text, text, jsonb, jsonb),
  cms_private.build_lang_meta(text, boolean, jsonb, timestamptz)
to authenticated;

revoke all on function
  cms_private.sync_project_translations(),
  cms_private.sync_article_translations()
from public, anon, authenticated;

drop trigger if exists projects_sync_translations on public.projects;
create trigger projects_sync_translations
  before insert or update on public.projects
  for each row execute function cms_private.sync_project_translations();

drop trigger if exists articles_sync_translations on public.articles;
create trigger articles_sync_translations
  before insert or update on public.articles
  for each row execute function cms_private.sync_article_translations();

-- Non-destructive backfill for LizhangApp EN/JA translations (without altering Chinese base columns)
-- and initial translation_meta population for preexisting records.
do $$
declare
  lizhang_translations constant jsonb := $json${
    "en": {
      "title": "LizhangApp",
      "subtitle": "Gift & Cash Tracker",
      "tagline": "Keep a clear record of every thoughtful gift",
      "category_label": "Android / Kotlin",
      "description": "Built with Jetpack Compose, Lizhang is an offline gift ledger for individuals and families, with contact import, independent reminders, Excel / CSV export and password-encrypted backups. No account required.",
      "overview": "Lizhang v1.0.0 (25) is now publicly available for Android 8.0 or later. Keep received and given cash gifts together with contacts, dates, occasions and notes. Review exchanges through yearly summaries, a monthly calendar and search. Contacts, gift records and reminders stay on your device; no account is required. A .lizhangbackup file contains contacts and gift records, excluding reminders and settings; Excel / CSV exports are for viewing and organizing records.",
      "features": [
        "Offline gift ledger: received / given gifts, linked contacts, custom occasions and notes",
        "Contacts: manual entry, selective address-book import, duplicate checks and bulk management",
        "History: per-contact exchanges, name / phone / note search and a monthly calendar",
        "Statistics: yearly received, given and net totals, plus month, occasion and contact summaries",
        "Independent reminders: once or yearly, on the day or 1 / 3 / 7 days ahead",
        "Excel / CSV export of all gift records, with headers in the selected app language",
        "Local .lizhangbackup files: plain or password-encrypted, validated before full restoration",
        "Seven interface languages, light / dark themes, system font scaling and first-use guidance",
        "No account or cloud service; backups contain contacts and gift records only"
      ],
      "development_notes": "Kotlin, Jetpack Compose and Material 3 use a layered MVVM / Repository architecture. Room stores contacts and gifts, StateFlow updates the UI, and amounts are stored as integer cents in CNY. The app declares no Internet permission; contact and notification permissions are requested only when their features are used. Versioned backups support integrity checks and PBKDF2-HMAC-SHA256 / AES-256-GCM encryption. Validated data is restored in one Room transaction, and backup passwords are not saved. Lazy lists, database aggregation and month-based calendar indexes reduce work when opening pages. Haze supplies frosted floating controls with a fallback for older Android versions.",
      "challenges_solutions": [
        {
          "challenge": "Keeping a long-lived personal ledger private, compatible and recoverable.",
          "solution": "Use a versioned .lizhangbackup format with integrity validation and optional password encryption. Check fields and relationships before confirmation, then replace contacts and gifts in one transaction. Reminders and settings are stored separately."
        },
        {
          "challenge": "Keeping lists, calendars and statistics responsive as records accumulate.",
          "solution": "Use lazy lists, database aggregation and background calculations. Read calendar data by month, reuse a date index and show the date grid before rendering records."
        }
      ]
    },
    "ja": {
      "title": "LizhangApp",
      "subtitle": "交際費・祝儀記録",
      "tagline": "一つひとつの心遣いを、わかりやすく記録",
      "category_label": "Android / Kotlin",
      "description": "個人や家族のためのオフライン祝儀・贈答記録アプリ。連絡先の取り込み、独立した日付リマインダー、Excel / CSV 出力、パスワード付きバックアップに対応。アカウント登録は不要です。",
      "overview": "礼账 v1.0.0（25）を正式公開しました。Android 8.0 以降に対応。受け取った礼金と贈った礼金を、連絡先・日付・用途・メモと一緒に記録し、年間集計・月間カレンダー・検索で振り返れます。連絡先・礼金・リマインダーは端末内に保存され、アカウント登録は不要です。.lizhangbackup に含まれるのは連絡先と礼金のみで、リマインダーや設定は含まれません。Excel / CSV は閲覧・整理用です。",
      "features": [
        "オフライン記録：受取・贈与、連絡先との関連付け、用途のカスタマイズとメモ",
        "連絡先管理：手動追加、端末の連絡先から選択して取り込み、重複確認、一括管理",
        "履歴確認：相手ごとのやり取り、名前・電話番号・メモの検索、月間カレンダー",
        "統計：年間の受取・贈与・差額、月別・用途別・相手別の集計",
        "独立リマインダー：1 回または毎年、当日または 1・3・7 日前に通知",
        "全礼金記録を Excel / CSV に出力し、見出しはアプリの言語に対応",
        ".lizhangbackup：通常形式またはパスワード暗号化、検証後に全件復元",
        "7 種類の表示言語、ライト・ダークテーマ、システム文字サイズ、初回ガイド",
        "アカウント・クラウド不要。バックアップ対象は連絡先と礼金のみ"
      ],
      "development_notes": "Kotlin、Jetpack Compose、Material 3 を使用し、MVVM と Repository により層を分離。Room と StateFlow でデータと画面を連携し、金額は人民元の最小単位「分」の整数で保存します。インターネット権限は宣言せず、連絡先・通知の権限は機能を使う際に申請します。バックアップは形式バージョン、整合性検証、PBKDF2-HMAC-SHA256 / AES-256-GCM 暗号化に対応。検証したデータを単一の Room トランザクションで復元し、パスワードは保存しません。遅延リスト、集計クエリ、月単位の日付索引で画面表示時の処理を抑えます。Haze によるすりガラス表現には旧 Android 向けの代替表示を用意しています。",
      "challenges_solutions": [
        {
          "challenge": "長く使う礼簿で、プライバシー・旧形式との互換性・復元の完全性を両立する。",
          "solution": "バージョン付き .lizhangbackup 形式に整合性検証と任意のパスワード暗号化を採用。項目と関連を検証して確認を得た後、連絡先と礼金を単一トランザクションで置き換えます。リマインダーと設定は別に保持します。"
        },
        {
          "challenge": "記録が増えても、一覧・カレンダー・統計を軽快に表示する。",
          "solution": "遅延リスト、データベース集計、バックグラウンド計算を利用。カレンダーは月単位で読み込み、日付索引を再利用し、記録より先に日付グリッドを表示します。"
        }
      ]
    }
  }$json$::jsonb;
begin
  update public.projects
  set translations = jsonb_strip_nulls(jsonb_build_object(
    'en', coalesce(translations->'en', lizhang_translations->'en'),
    'ja', coalesce(translations->'ja', lizhang_translations->'ja')
  ))
  where slug = 'lizhang'
    and (not (translations ? 'en') or not (translations ? 'ja'));

  update public.projects
  set translations = translations
  where translation_meta = '{}'::jsonb;

  update public.articles
  set translations = translations
  where translation_meta = '{}'::jsonb;
end $$;

comment on column public.projects.translations is 'Optional localized EN/JA project text fields; Chinese remains in base columns.';
comment on column public.projects.translation_meta is 'Trigger-maintained completeness status and verification timestamps for zh/en/ja.';
comment on column public.projects.translations_updated_at is 'Timestamp of the latest change to translations JSONB.';
comment on column public.articles.translations is 'Optional localized EN/JA article fields and structured content; Chinese remains in base columns.';
comment on column public.articles.translation_meta is 'Trigger-maintained completeness status and verification timestamps for zh/en/ja.';
comment on column public.articles.translations_updated_at is 'Timestamp of the latest change to translations JSONB.';

commit;
