import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const admin = '11111111-1111-4111-8111-111111111111';
const member = '22222222-2222-4222-8222-222222222222';
const accountId = 'aaaaaaaa-1111-4111-8111-111111111111';
const postId = 'bbbbbbbb-1111-4111-8111-111111111111';

const m4Migration = readFileSync('supabase/migrations/20261210000000_add_multilingual_cms_m4.sql', 'utf8');
const m4Rollback = readFileSync('supabase/rollbacks/cms_m4.sql', 'utf8');
const m4Smoke = readFileSync('supabase/tests/cms_m4_security_smoke.sql', 'utf8');

async function asRole(role: 'anon' | 'authenticated', user: string, aal: string, fn: () => Promise<void>) {
  await db.exec(`set role ${role}; set request.jwt.claim.sub = '${user}'; set request.jwt.claim.aal = '${aal}';`);
  try {
    await fn();
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub; reset request.jwt.claim.aal;');
  }
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create table auth.mfa_factors(user_id uuid, status text, factor_type text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select jsonb_build_object('aal', nullif(current_setting('request.jwt.claim.aal', true), '')) $$;
    grant usage on schema public, auth, storage to anon, authenticated;
    grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/20260916000000_initial_schema.sql', 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  await db.exec(`insert into auth.users values ('${admin}'), ('${member}');`);
  await db.exec(readFileSync('supabase/migrations/20260916044953_fix_backend_v1.sql', 'utf8'));
  await db.exec(`
    insert into public.admin_users(user_id) values ('${admin}');
    insert into auth.mfa_factors values ('${admin}', 'verified', 'totp');
  `);
  await db.exec(readFileSync('supabase/migrations/20261004093439_enforce_admin_mfa.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261108173132_add_private_distribution_m1.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/20261109161000_report_distribution_version_conflicts.sql', 'utf8'));
  await db.exec(m4Migration);
}, 30000);

afterAll(async () => {
  await db.close();
});

it('migrates legacy projects and articles non-destructively and backfills lizhang EN/JA', async () => {
  await db.exec(m4Smoke);
  const lizhang = await db.query<{
    title: string;
    subtitle: string;
    translations: { en?: { title: string; subtitle: string; overview: string }; ja?: { title: string; subtitle: string; overview: string } };
    translation_meta: Record<string, { status: string; updated_at: string | null; verified_at: string | null }>;
    translations_updated_at: string | null;
  }>("select title, subtitle, translations, translation_meta, translations_updated_at from public.projects where slug = 'lizhang'");

  expect(lizhang.rows).toHaveLength(1);
  const row = lizhang.rows[0]!;
  expect(row.title).toBe('LizhangApp');
  expect(row.subtitle).toBe('礼金记账');
  expect(row.translations.en?.subtitle).toBe('Gift & Cash Tracker');
  expect(row.translations.en?.overview).toContain('Lizhang v1.0.0 (25)');
  expect(row.translations.ja?.subtitle).toBe('交際費・祝儀記録');
  expect(row.translations.ja?.overview).toContain('礼账 v1.0.0（25）');
  expect(row.translation_meta.zh?.status).toBe('complete');
  expect(row.translation_meta.en?.status).toBe('complete');
  expect(row.translation_meta.ja?.status).toBe('complete');
  expect(row.translation_meta.en?.verified_at).toBeTruthy();
  expect(row.translations_updated_at).toBeTruthy();

  const onlineExam = await db.query<{
    title: string;
    translations: Record<string, unknown>;
    translation_meta: Record<string, { status: string }>;
  }>("select title, translations, translation_meta from public.projects where slug = 'online-exam'");
  expect(onlineExam.rows[0]!.title).toBe('在线考试与评测系统');
  expect(onlineExam.rows[0]!.translations).toEqual({});
  expect(onlineExam.rows[0]!.translation_meta.zh?.status).toBe('complete');
  expect(onlineExam.rows[0]!.translation_meta.en?.status).toBe('missing');
  expect(onlineExam.rows[0]!.translation_meta.ja?.status).toBe('missing');

  const legacyArticles = await db.query<{ count: number }>('select count(*)::int as count from public.articles');
  expect(legacyArticles.rows[0]!.count).toBe(9);
  const firstArticle = await db.query<{ translation_meta: Record<string, { status: string }> }>(
    "select translation_meta from public.articles where slug = 'think-before-code'"
  );
  expect(firstArticle.rows[0]!.translation_meta.zh?.status).toBe('complete');
  expect(firstArticle.rows[0]!.translation_meta.en?.status).toBe('missing');
});

it('reapplying the M4 migration is idempotent and preserves custom translations', async () => {
  await asRole('authenticated', admin, 'aal2', async () => {
    await db.query(
      "update public.projects set translations = jsonb_set(translations, '{en,subtitle}', '\"Custom Gift Tracker\"'::jsonb) where slug = 'lizhang'"
    );
  });
  await db.exec(m4Migration);
  const after = await db.query<{ subtitle: string }>(
    "select translations->'en'->>'subtitle' as subtitle from public.projects where slug = 'lizhang'"
  );
  expect(after.rows[0]!.subtitle).toBe('Custom Gift Tracker');
});

it('enforces RLS and MFA boundaries for drafts and multilingual mutations', async () => {
  await asRole('authenticated', admin, 'aal2', async () => {
    await db.query(`
      insert into public.projects (id, slug, title, status, translations)
      values ('draft-i18n', 'draft-i18n', '草稿项目', 'draft', '{"en":{"title":"Draft EN"}}'::jsonb)
    `);
    await db.query(`
      insert into public.articles (id, slug, title, status, translations)
      values ('draft-note', 'draft-note', '草稿笔记', 'draft', '{"ja":{"title":"下書きノート"}}'::jsonb)
    `);
  });

  for (const [role, user, aal] of [
    ['anon', '', ''],
    ['authenticated', member, 'aal2'],
    ['authenticated', admin, 'aal1'],
  ] as const) {
    await asRole(role, user, aal, async () => {
      expect((await db.query("select id from public.projects where id = 'draft-i18n'")).rows).toEqual([]);
      expect((await db.query("select id from public.articles where id = 'draft-note'")).rows).toEqual([]);
      await expect(
        db.query("insert into public.projects (slug, title, translations) values ('bad', 'Bad', '{}'::jsonb)")
      ).rejects.toThrow();
      if (role === 'anon') {
        await expect(db.query("update public.projects set translations = '{}'::jsonb")).rejects.toThrow();
      } else {
        expect((await db.query("update public.projects set translations = '{}'::jsonb where slug = 'lizhang' returning id")).rows).toEqual([]);
      }
    });
  }
});

it('validates translations JSON structure and prevents spoofing translation_meta', async () => {
  await asRole('authenticated', admin, 'aal2', async () => {
    await expect(
      db.query(`update public.projects set translations = '{"zh":{"title":"forbidden"}}'::jsonb where slug = 'draft-i18n'`)
    ).rejects.toThrow();
    await expect(
      db.query(`update public.projects set translations = '{"en":{"unknown":"bad"}}'::jsonb where slug = 'draft-i18n'`)
    ).rejects.toThrow();
    await expect(
      db.query(`update public.projects set translations = $1::jsonb where slug = 'draft-i18n'`, [JSON.stringify({ en: { title: 'x'.repeat(201) } })])
    ).rejects.toThrow();
    await expect(
      db.query(`update public.articles set translations = '{"en":{"content":{"sections":[{"heading":"No body"}]}}}'::jsonb where slug = 'draft-note'`)
    ).rejects.toThrow();

    // Even if client tries to force verified complete status on an incomplete translation, trigger resets it honestly.
    const res = await db.query<{ translation_meta: Record<string, { status: string; verified_at: string | null }> }>(`
      update public.projects
      set translations = '{"en":{"title":"Only title"}}'::jsonb,
          translation_meta = '{"en":{"status":"complete","verified_at":"2026-01-01T00:00:00Z"}}'::jsonb
      where slug = 'draft-i18n'
      returning translation_meta
    `);
    expect(res.rows[0]!.translation_meta.en?.status).toBe('incomplete');
    expect(res.rows[0]!.translation_meta.en?.verified_at).toBeNull();
  });
});

it('keeps content distribution module compatible with multilingual projects', async () => {
  await asRole('authenticated', admin, 'aal2', async () => {
    await db.query(
      "insert into public.distribution_accounts(id, platform, name, project_id) values ($1, 'xiaohongshu', '礼账官号', 'lizhang')",
      [accountId]
    );
    const saved = await db.query<{ result: { id: string; project_id: string } }>(
      'select public.save_distribution_post($1, null, $2::jsonb, $3::uuid[], array[]::uuid[]) as result',
      [
        postId,
        JSON.stringify({
          title: '礼账更新宣传',
          body: '正文内容',
          tags: ['礼账'],
          content_type: 'image_text',
          project_id: 'lizhang',
          promotion_goal: 'download',
          status: 'draft',
        }),
        [accountId],
      ]
    );
    expect(saved.rows[0]!.result.project_id).toBe('lizhang');
  });
});

it('rejects stale conditional update when only translations changed independently without changing updated_at', async () => {
  await asRole('authenticated', admin, 'aal2', async () => {
    const inserted = await db.query<{
      id: string;
      updated_at: string;
      translations_updated_at: string | null;
    }>(`
      insert into public.projects (id, slug, title, status, translations)
      values ('atomic-proj', 'atomic-proj', '并发锁项目', 'published', '{}'::jsonb)
      returning id, updated_at::text as updated_at, translations_updated_at::text as translations_updated_at
    `);
    const snap = inserted.rows[0]!;
    expect(snap.translations_updated_at).toBeNull();

    // Concurrent process updates ONLY translations (updated_at intentionally untouched; trigger updates translations_updated_at).
    const concurrent = await db.query<{
      updated_at: string;
      translations_updated_at: string | null;
    }>(`
      update public.projects
      set translations = '{"en":{"title":"Concurrent Translation"}}'::jsonb
      where id = $1
      returning updated_at::text as updated_at, translations_updated_at::text as translations_updated_at
    `, [snap.id]);
    expect(concurrent.rows[0]!.updated_at).toBe(snap.updated_at);
    expect(concurrent.rows[0]!.translations_updated_at).not.toBeNull();

    // Stale conditional update guarding both updated_at and translations_updated_at matches 0 rows instead of overwriting.
    const staleAttempt = await db.query<{ id: string }>(`
      update public.projects
      set title = 'Stale Overwrite Title',
          translations = '{"en":{"title":"Old Package Translation"}}'::jsonb
      where id = $1
        and updated_at = $2::timestamptz
        and translations_updated_at is not distinct from $3::timestamptz
      returning id
    `, [snap.id, snap.updated_at, snap.translations_updated_at]);
    expect(staleAttempt.rows).toEqual([]);

    const current = await db.query<{ title: string; en_title: string }>(
      "select title, translations->'en'->>'title' as en_title from public.projects where id = 'atomic-proj'"
    );
    expect(current.rows[0]!.title).toBe('并发锁项目');
    expect(current.rows[0]!.en_title).toBe('Concurrent Translation');
  });
});

it('supports clean rollback and reapply without losing base content rows', async () => {
  await db.exec(m4Rollback);
  const cols = await db.query<{ count: number }>(
    "select count(*)::int as count from information_schema.columns where table_schema='public' and table_name in ('projects','articles') and column_name='translations'"
  );
  expect(cols.rows[0]!.count).toBe(0);
  const count = await db.query<{ count: number }>('select count(*)::int as count from public.projects');
  expect(count.rows[0]!.count).toBeGreaterThanOrEqual(9);
  await db.exec(m4Migration);
  await db.exec(m4Smoke);
});
