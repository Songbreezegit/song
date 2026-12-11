import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { fixture, login } from './fixtures/backend';
import { SAMPLE_PROJECT_PACKAGE_JSON } from '../../src/lib/contentPackage';

const screenshotDir = path.resolve(process.cwd(), 'docs/cms-m4/screenshots');
fs.mkdirSync(screenshotDir, { recursive: true });

function attachErrorWatchers(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Fixture intentionally simulates 500/409 responses during negative tests.
      if (!text.includes('Failed to load resource')) errors.push(`console: ${text}`);
    }
  });
  return errors;
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
}

const lizhangRow = {
  id: 'proj-lizhang',
  slug: 'lizhang',
  title: '礼账',
  subtitle: '礼金往来与人情记录助手',
  tagline: '把每一次人情往来都记在手心',
  category: 'android',
  category_label: 'Android 应用',
  year: '2026',
  featured: true,
  description: '礼账是一款专注于人情礼金记录与事件管理的本地优先 Android 应用。',
  overview: '帮助个人与家庭清晰记录随礼、收礼与人情往来明细，支持离线备份与多维统计。',
  features: ['事件与联系人双向关联', '收礼 / 随礼收支统计汇总', '纯本地存储并支持一键备份恢复'],
  development_notes: '基于 Kotlin 与 Jetpack Compose 构建，面向高频离线记录场景做启动性能优化。',
  challenges_solutions: [],
  tech_stack: ['Kotlin', 'Jetpack Compose', 'Room', 'Material 3'],
  github_url: 'https://github.com/Songbreezegit/LizhangApp',
  live_url: 'https://lizhang.songisle.xyz/',
  cover_image: '/assets/work/work-lizhang-cover.webp',
  image_theme: { bgColor: '#E9EEE5', accentColor: '#78957C', type: 'mobile' },
  translations: {
    en: {
      title: 'Lizhang (DB)',
      subtitle: 'Personal Gift Money Ledger',
      tagline: 'Clear ledger for social gifts and reciprocity',
      category_label: 'Android App',
      description: 'Database-maintained English intro for LizhangApp gift ledger on Android.',
      overview: 'Database-maintained English overview: track gifts given and received across events offline.',
      features: ['Event & contact cross-indexing', 'Gift balance analytics', 'Local backup & restore'],
      development_notes: 'Maintained in database JSONB and rendered ahead of legacy local translation files.',
    },
    ja: {
      title: '礼帳 (DB)',
      subtitle: 'ご祝儀・お祝い金記録アプリ',
      tagline: '大切な人との贈答記録をすっきり管理',
      category_label: 'Android アプリ',
      description: 'データベースで管理されている礼帳の日本語紹介文です。',
      overview: 'データベースから読み込まれた礼帳の詳細概要：オフラインで安心して冠婚葬祭の記録を管理できます。',
      features: ['イベント・連絡先ごとの集計', '収支サマリーの可視化', 'ローカルバックアップ・復元'],
      development_notes: 'Kotlin と Jetpack Compose により快適なオフライン体験を実現しました。',
    },
  },
  translation_meta: {
    zh: { status: 'complete', updated_at: '2026-12-09T00:00:00Z', verified_at: '2026-12-09T00:00:00Z' },
    en: { status: 'complete', updated_at: '2026-12-09T00:00:00Z', verified_at: '2026-12-09T00:00:00Z' },
    ja: { status: 'complete', updated_at: '2026-12-09T00:00:00Z', verified_at: '2026-12-09T00:00:00Z' },
  },
  status: 'published',
  sort_order: 1,
  published_at: '2026-09-16T00:00:00Z',
  created_at: '2026-09-16T00:00:00Z',
  updated_at: '2026-12-09T00:00:00Z',
};

const legacyChineseProject = {
  id: 'proj-legacy',
  slug: 'legacy-tool',
  title: '旧版命令行工具',
  subtitle: '未配置译文的存量项目',
  tagline: '历史数据库记录兼容示例',
  category: 'tools',
  category_label: '效率工具',
  year: '2025',
  featured: false,
  description: '验证仅含中文字段的老项目在迁移与回退下仍可正常展示。',
  overview: '历史老项目没有任何 translations 字段时的兼容验证。',
  features: ['开箱兼容旧字段'],
  development_notes: '保留原始中文字段结构。',
  challenges_solutions: [],
  tech_stack: ['TypeScript'],
  github_url: '',
  live_url: '',
  cover_image: '',
  image_theme: { bgColor: '#E8EEF5', accentColor: '#2563EB', type: 'terminal' },
  translations: {},
  status: 'published',
  sort_order: 2,
  published_at: '2026-08-01T00:00:00Z',
  created_at: '2026-08-01T00:00:00Z',
  updated_at: '2026-08-01T00:00:00Z',
};

const chineseOnlyNote = {
  id: 'art-zh-only',
  slug: 'legacy-chinese-note',
  title: '仅中文存档笔记',
  subtitle: '验证外语访问时按链回退至中文并展示提示',
  category: '随笔',
  category_slug: 'notes',
  date: '2026.08.15',
  year: '2026',
  read_time: '3 min',
  excerpt: '这是一篇暂无英文与日文翻译的中文笔记。',
  content: {
    lead: '当访问英文或日文界面且当前文章没有外语翻译时，系统不会捏造机器译文，而是回退至中文并给出说明。',
    sections: [
      {
        heading: '回退规则说明',
        body: ['保留原始中文正文，同时展示顶部提示横幅。'],
      },
    ],
  },
  tags: ['记录'],
  translations: {},
  status: 'published',
  sort_order: 2,
  published_at: '2026-08-15T00:00:00Z',
  created_at: '2026-08-15T00:00:00Z',
  updated_at: '2026-08-15T00:00:00Z',
};

test('LizhangApp switches zh/en/ja from DB translations while keeping slug and legacy records', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  state.projects.push(structuredClone(lizhangRow), structuredClone(legacyChineseProject));
  state.articles.push(structuredClone(chineseOnlyNote));

  await page.goto('/zh/?project=lizhang');
  const zhDialog = page.getByRole('dialog');
  await expect(zhDialog).toBeVisible();
  await expect(zhDialog).toContainText('礼账');
  await expect(zhDialog).toContainText('帮助个人与家庭清晰记录随礼');

  await page.goto('/en/?project=lizhang');
  await expect(page).toHaveURL(/\/en\/\?project=lizhang$/);
  const enDialog = page.getByRole('dialog');
  await expect(enDialog).toContainText('Lizhang (DB)');
  await expect(enDialog).toContainText('Database-maintained English overview');
  await expect(enDialog.locator('a[href*="LiZhang-v1.0.0-25-release.apk"]')).toBeVisible();
  await expect(enDialog.locator('a[href="https://lizhang.songisle.xyz/"]')).toBeVisible();

  await page.goto('/ja/?project=lizhang');
  await expect(page).toHaveURL(/\/ja\/\?project=lizhang$/);
  const jaDialog = page.getByRole('dialog');
  await expect(jaDialog).toContainText('礼帳 (DB)');
  await expect(jaDialog).toContainText('データベースから読み込まれた礼帳の詳細概要');
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: path.join(screenshotDir, 'public-lizhang-ja.png'), fullPage: false });

  // Legacy Chinese-only project renders gracefully on EN work listing via fallback
  await page.goto('/en/work');
  const expandWork = page.getByRole('button', { name: /more projects to explore/i });
  if (await expandWork.isVisible()) await expandWork.click();
  await expect(page.getByRole('heading', { name: '旧版命令行工具' })).toBeVisible();

  // Chinese-only note shows fallback notice banner on JA page
  await page.goto('/ja/?note=legacy-chinese-note');
  const noteDialog = page.getByRole('dialog');
  await expect(noteDialog).toContainText('仅中文存档笔记');
  await expect(noteDialog.locator('.article-fallback-banner')).toBeVisible();
  await page.screenshot({ path: path.join(screenshotDir, 'public-note-fallback-ja.png'), fullPage: false });

  expect(errors).toEqual([]);
});

test('Project 3-language editor isolates languages, tracks honest incomplete state, previews drafts, and publishes StillDue', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  await login(page);
  await expect(page).toHaveURL(/\/admin\/dashboard$/);

  await page.goto('/admin/projects/new');
  await page.locator('#project-slug').fill('stilldue');
  await page.locator('#project-year').fill('2026');
  await page.locator('#project-category').selectOption('android');
  await page.locator('#live-url').fill('https://stilldue.songisle.xyz/');

  // Fill Chinese copy
  await page.locator('#project-title').fill('StillDue');
  await page.locator('#project-subtitle').fill('未完成的事，会再提醒你');
  await page.locator('#project-tagline').fill('随手记下，到时提醒，让重要的事不再被遗忘');
  await page.locator('#project-category-label').fill('Android / Compose');
  await page.locator('#project-desc').fill('专注持续提醒与子清单的 Android 原生提醒应用。');
  await page.locator('#project-overview').fill('围绕 Today / Later / Done 清晰分区，支持快速记录与持续提醒。');
  await page.locator('#project-dev-notes').fill('使用 Kotlin 与 Jetpack Compose 构建，强调低功耗离线可靠。');
  await page.getByLabel('添加 中文 功能特性').fill('持续提醒：按有限间隔再通知');
  await page.getByRole('button', { name: '添加' }).nth(1).click();

  // Switch to English tab -> partial input must keep honest incomplete/unsaved state and never overwrite zh
  await page.getByRole('tab', { name: /English/ }).click();
  await page.locator('#project-en-title').fill('StillDue');
  await page.locator('#project-en-subtitle').fill('Reminders that come back');
  await expect(page.getByRole('tab', { name: /English/ })).not.toContainText('已完成');

  // Switch to Japanese tab -> fill full Japanese copy
  await page.getByRole('tab', { name: /日本語/ }).click();
  await page.locator('#project-ja-title').fill('StillDue');
  await page.locator('#project-ja-subtitle').fill('未完了の予定を、もう一度リマインド');
  await page.locator('#project-ja-tagline').fill('思いついた瞬間に記録し、やり終えるまでそっと知らせる');
  await page.locator('#project-ja-desc').fill('継続リマインドとチェックリストを備えた Android リマインダー。');
  await page.locator('#project-ja-overview').fill('Today・Later・Done で未完了タスクを整理できます。');
  await page.locator('#project-ja-dev-notes').fill('Kotlin と Jetpack Compose で構築。');
  await page.getByLabel('添加 日本語 功能特性').fill('継続リマインド');
  await page.getByRole('button', { name: '添加' }).nth(1).click();

  // Verify switching back to Chinese retains Chinese copy untouched
  await page.getByRole('tab', { name: /中文/ }).click();
  await expect(page.locator('#project-subtitle')).toHaveValue('未完成的事，会再提醒你');
  await expect(page.locator('#project-desc')).toHaveValue('专注持续提醒与子清单的 Android 原生提醒应用。');

  // Save incomplete English draft first -> must remain honest incomplete, never '已完成'
  await page.getByRole('button', { name: '存为草稿' }).click();
  await expect(page).toHaveURL(/\/admin\/projects\/created-\d+$/);
  await expect(page.locator('#project-title')).toHaveValue('StillDue');
  expect(state.projects[0]?.status).toBe('draft');
  expect(state.projects[0]?.translation_meta?.en?.status).toBe('incomplete');

  // Now complete English fields + screenshot + draft preview + publish
  await page.getByRole('tab', { name: /English/ }).click();
  await page.locator('#project-en-tagline').fill('Capture what matters and get things done');
  await page.locator('#project-en-desc').fill('Focused Android reminder app with persistent alerts and checklists.');
  await page.locator('#project-en-overview').fill('StillDue keeps unfinished tasks visible across Today, Later, and Done.');
  await page.locator('#project-en-dev-notes').fill('Built natively with Kotlin and Jetpack Compose.');
  await page.getByLabel('添加 English 功能特性').fill('Persistent interval reminders');
  await page.getByRole('button', { name: '添加' }).nth(1).click();

  await page.screenshot({ path: path.join(screenshotDir, 'admin-project-i18n-editor.png'), fullPage: true });

  // Preview multi-language versions while still a draft
  await page.getByRole('button', { name: '预览效果', exact: true }).click();
  const previewDialog = page.getByRole('dialog');
  await expect(previewDialog).toBeVisible();
  await expect(previewDialog).toContainText('Reminders that come back');
  await previewDialog.getByRole('group', { name: '切换预览语言' }).getByRole('button', { name: '日本語' }).click();
  await expect(previewDialog).toContainText('未完了の予定を、もう一度リマインド');
  await page.screenshot({ path: path.join(screenshotDir, 'admin-draft-preview.png'), fullPage: false, animations: 'disabled' });
  await previewDialog.getByRole('button', { name: '关闭预览' }).click();

  await page.getByRole('button', { name: '保存并发布' }).click();
  await expect(page.getByRole('status')).toContainText('项目保存更新成功！');
  expect(state.projects[0]?.status).toBe('published');
  expect(state.projects[0]?.translation_meta?.en?.status).toBe('complete');

  // Verify public EN & JA rendering of StillDue
  await page.goto('/en/?project=stilldue');
  const publicDialog = page.getByRole('dialog');
  await expect(publicDialog).toContainText('StillDue keeps unfinished tasks visible across Today, Later, and Done.');
  await page.screenshot({ path: path.join(screenshotDir, 'public-stilldue-en.png'), fullPage: false });

  await page.goto('/ja/?project=stilldue');
  await expect(page.getByRole('dialog')).toContainText('Today・Later・Done で未完了タスクを整理できます。');
  await assertNoHorizontalOverflow(page);

  expect(errors).toEqual([]);
});

test('Article 3-language editor isolates tabs and publishes multilingual title, excerpt, and sections', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  await login(page);

  await page.goto('/admin/articles/new');
  await page.locator('#article-slug').fill('calm-i18n-notes');
  await page.locator('#article-title').fill('把三语文章放进一个清晰工作台');
  await page.locator('#article-subtitle').fill('兼容中文主库的多语言实践');
  await page.locator('#article-category').fill('工程实践');
  await page.locator('#article-excerpt').fill('中文摘要：结构化保存中英日文章内容。');
  await page.locator('#article-lead').fill('中文导语：让每次编辑都在清晰的边界内完成。');
  await page.getByRole('button', { name: /添加小节/ }).click();
  await page.locator('#article-section-0-heading').fill('一、字段隔离');
  await page.locator('#article-section-0-body').fill('切换选项卡只修改当前语言的译文内容。');

  await page.getByRole('tab', { name: /English/ }).click();
  await page.locator('#article-en-title').fill('Calm Multilingual Article Workflow');
  await page.locator('#article-en-subtitle').fill('Structured i18n publishing without duplicate metadata');
  await page.locator('#article-en-category').fill('Engineering');
  await page.locator('#article-en-excerpt').fill('English excerpt: isolated language editing with honest readiness state.');
  await page.locator('#article-en-lead').fill('English lead: one shared slug and publication flow across three languages.');
  await page.getByRole('button', { name: /同步中文小节骨架/ }).click();
  await page.locator('#article-en-section-0-heading').fill('1. Isolated Language Editing');
  await page.locator('#article-en-section-0-body').fill('Editing English sections leaves Chinese and Japanese intact.');

  await page.getByRole('tab', { name: /日本語/ }).click();
  await page.locator('#article-ja-title').fill('落ち着いた多言語記事ワークフロー');
  await page.locator('#article-ja-subtitle').fill('共通メタ情報と独立した三言語本文');
  await page.locator('#article-ja-category').fill('開発メモ');
  await page.locator('#article-ja-excerpt').fill('日本語抜粋：英語や日本語の未完成状態も正確に把握できます。');
  await page.locator('#article-ja-lead').fill('日本語リード：一つのワークスペースで三言語の公開状態を管理します。');
  await page.getByRole('button', { name: /同步中文小节骨架/ }).click();
  await page.locator('#article-ja-section-0-heading').fill('1. 言語ごとの編集分離');
  await page.locator('#article-ja-section-0-body').fill('日本語タブでの編集は他の言語を上書きしません。');

  await page.screenshot({ path: path.join(screenshotDir, 'admin-article-i18n-editor.png'), fullPage: true });

  await page.getByRole('button', { name: '保存并发布' }).click();
  await expect(page).toHaveURL(/\/admin\/articles\/created-\d+$/);
  await expect(page.locator('#article-title')).toHaveValue('把三语文章放进一个清晰工作台');
  expect(state.articles).toHaveLength(1);

  await page.goto('/en/?note=calm-i18n-notes');
  const enDialog = page.getByRole('dialog');
  await expect(enDialog).toContainText('Calm Multilingual Article Workflow');
  await expect(enDialog).toContainText('1. Isolated Language Editing');
  await expect(enDialog.locator('.article-fallback-banner')).toHaveCount(0);
  await page.screenshot({ path: path.join(screenshotDir, 'public-article-en.png'), fullPage: false });

  await page.goto('/ja/?note=calm-i18n-notes');
  const jaDialog = page.getByRole('dialog');
  await expect(jaDialog).toContainText('落ち着いた多言語記事ワークフロー');
  await expect(jaDialog).toContainText('1. 言語ごとの編集分離');
  await expect(jaDialog.locator('.article-fallback-banner')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('Content package import validates errors without data loss, shows conflict diff, deduplicates repeat imports, and rolls back failed saves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  await login(page);

  await page.goto('/admin/import');
  const jsonInput = page.locator('#content-package-json');

  // 1. Invalid JSON keeps user input intact and reports explicit reason
  const badJson = '{ "kind": "project", broken';
  await jsonInput.fill(badJson);
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.getByRole('alert')).toContainText('JSON');
  await expect(jsonInput).toHaveValue(badJson);

  // 2. Load valid project sample (StillDue) and save as draft
  await page.getByRole('button', { name: '加载项目示例' }).click();
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.getByText('Schema 校验通过')).toBeVisible();
  await expect(page.getByText('Slug「stilldue」尚未被占用')).toBeVisible();
  await page.getByRole('button', { name: '保存为草稿' }).click();
  await expect(page.getByRole('status')).toContainText('保存为草稿');
  expect(state.projects.filter(p => p.slug === 'stilldue')).toHaveLength(1);
  expect(state.projects[0]?.status).toBe('draft');

  // 3. Re-import updated StillDue package -> must detect conflict & diff, block auto-overwrite
  const pkg = JSON.parse(SAMPLE_PROJECT_PACKAGE_JSON);
  pkg.zh.subtitle = '未完成的事，会再提醒你（新版）';
  pkg.en.subtitle = 'Reminders that persist calmly';
  const updatedJson = JSON.stringify(pkg, null, 2);

  await jsonInput.fill(updatedJson);
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.getByRole('region', { name: 'Slug 冲突与更新确认' })).toBeVisible();
  await expect(page.locator('.admin-import-diff-table')).toContainText('Reminders that persist calmly');
  await page.screenshot({ path: path.join(screenshotDir, 'admin-content-import-diff.png'), fullPage: true });

  // Button is disabled until user explicitly checks confirmation
  const publishUpdateBtn = page.getByRole('button', { name: '更新并立即发布' });
  await expect(publishUpdateBtn).toBeDisabled();
  await page.getByLabel(/确认更新已存在的「stilldue」记录/).check();

  // 4. Simulate DB error -> must show clear error, keep input, and not mutate existing row or duplicate
  state.error = true;
  await publishUpdateBtn.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(jsonInput).toHaveValue(updatedJson);
  expect(state.projects).toHaveLength(1);
  expect(state.projects[0]?.subtitle).toBe('未完成的事，会再提醒你');
  expect(state.projects[0]?.status).toBe('draft');

  // 5. Recover and update single record
  state.error = false;
  await publishUpdateBtn.click();
  await expect(page.getByRole('status')).toContainText('内容包已校验并发布');
  expect(state.projects).toHaveLength(1);
  expect(state.projects[0]?.status).toBe('published');
  expect(state.projects[0]?.subtitle).toBe('未完成的事，会再提醒你（新版）');

  expect(errors).toEqual([]);
});

test('Unauthenticated visitors cannot access drafts or admin routes, and mobile layout has zero overflow', async ({ page }) => {
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  state.projects.push({
    ...lizhangRow,
    id: 'draft-proj',
    slug: 'secret-draft-project',
    title: '未发布草稿项目',
    status: 'draft',
  });
  state.articles.push({
    ...chineseOnlyNote,
    id: 'draft-art',
    slug: 'secret-draft-article',
    title: '未发布草稿文章',
    status: 'draft',
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/import');
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.goto('/zh/');
  await expect(page.locator('#work')).not.toContainText('未发布草稿项目');
  await expect(page.locator('#notes')).not.toContainText('未发布草稿文章');
  await assertNoHorizontalOverflow(page);

  await page.goto('/en/');
  await expect(page.locator('.site.is-ready')).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: path.join(screenshotDir, 'public-mobile-en.png'), fullPage: false, animations: 'disabled' });

  expect(errors).toEqual([]);
});

test('Incremental project import preserves omitted and blank fields, clears explicitly via clear_fields/null, and stays idempotent', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  state.projects.push({
    id: 'proj-stilldue-existing',
    slug: 'stilldue',
    title: 'StillDue',
    subtitle: '原有中文副标题',
    tagline: '原有中文定位',
    category: 'android',
    category_label: 'Android / Kotlin',
    year: '2025',
    featured: true,
    description: '原有中文卡片简介',
    overview: '原有中文项目概览',
    features: ['持续提醒', '快速记录'],
    development_notes: '原有工程思考',
    challenges_solutions: [{ challenge: '原有难点', solution: '原有解法' }],
    tech_stack: ['Kotlin', 'Compose'],
    github_url: 'https://github.com/Songbreezegit/example',
    live_url: 'https://stilldue.songisle.xyz/',
    cover_image: '/assets/work/work-lizhang-cover.webp',
    image_theme: { bgColor: '#112233', accentColor: '#38BDF8', type: 'mobile' },
    translations: {
      en: {
        title: 'StillDue EN',
        subtitle: 'Old EN Sub',
        overview: 'Existing EN overview',
        features: ['Existing EN feature'],
      },
      ja: {
        title: 'StillDue JA',
        overview: 'Existing JA overview',
      },
    },
    status: 'published',
    sort_order: 7,
    published_at: '2026-12-01T00:00:00Z',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  });

  await login(page);
  await page.goto('/admin/import');
  const jsonInput = page.locator('#content-package-json');

  // 1. Incremental update with omitted fields and blank cover_image placeholder
  const patchJson = JSON.stringify({
    schemaVersion: '1.0',
    kind: 'project',
    mode: 'update',
    slug: 'stilldue',
    cover_image: '',
    image_theme: { accentColor: '#00AA77' },
    zh: { overview: '增量更新后的中文概览' },
    en: { subtitle: 'Incremental EN Sub' },
  }, null, 2);

  await jsonInput.fill(patchJson);
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.getByText('已保护数据库现有内容')).toContainText('cover_image');
  await expect(page.locator('.admin-import-diff-table')).toContainText('增量更新后的中文概览');
  await expect(page.locator('.admin-import-diff-table')).toContainText('Incremental EN Sub');
  await expect(page.locator('.admin-import-diff-table')).toContainText('#00AA77');

  await page.getByLabel(/确认更新已存在的「stilldue」记录/).check();
  await page.getByRole('button', { name: '更新并立即发布' }).click();
  await expect(page.getByRole('status')).toContainText('内容包已校验并发布');

  // Verify omitted DB fields & sibling language fields stayed intact
  expect(state.projects).toHaveLength(1);
  expect(state.projects[0]?.cover_image).toBe('/assets/work/work-lizhang-cover.webp');
  expect(state.projects[0]?.github_url).toBe('https://github.com/Songbreezegit/example');
  expect(state.projects[0]?.sort_order).toBe(7);
  expect(state.projects[0]?.image_theme).toEqual({ bgColor: '#112233', accentColor: '#00AA77', type: 'mobile' });
  expect(state.projects[0]?.subtitle).toBe('原有中文副标题');
  expect(state.projects[0]?.overview).toBe('增量更新后的中文概览');
  expect(state.projects[0]?.challenges_solutions).toEqual([{ challenge: '原有难点', solution: '原有解法' }]);
  expect(state.projects[0]?.translations?.en?.overview).toBe('Existing EN overview');
  expect(state.projects[0]?.translations?.en?.subtitle).toBe('Incremental EN Sub');
  expect(state.projects[0]?.translations?.ja?.overview).toBe('Existing JA overview');

  // 2. Re-importing identical package shows 0 diff (idempotency)
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.getByText(/没有字段差异/)).toBeVisible();

  // 3. Explicit clearing via clear_fields and null clears only specified targets
  await jsonInput.fill(JSON.stringify({
    schemaVersion: '1.0',
    kind: 'project',
    slug: 'stilldue',
    clear_fields: ['zh.challenges_solutions'],
    cover_image: null,
  }, null, 2));
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await expect(page.locator('.admin-import-diff-table')).toContainText('显式清空');
  await expect(page.locator('.admin-import-diff-table')).toContainText('封面图片');
  await expect(page.locator('.admin-import-diff-table')).toContainText('挑战与解决方案');

  await page.getByLabel(/确认更新已存在的「stilldue」记录/).check();
  await page.getByRole('button', { name: '更新并立即发布' }).click();
  await expect(page.getByRole('status')).toContainText('内容包已校验并发布');
  expect(state.projects[0]?.cover_image).toBe('');
  expect(state.projects[0]?.challenges_solutions).toEqual([]);

  expect(errors).toEqual([]);
});

test('Article import diffs full section internals without section count shift and blocks concurrent overwrites', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  state.articles.push({
    id: 'art-concurrent',
    slug: 'deep-article-sync',
    title: '深度结构化笔记',
    subtitle: '原文副标题',
    category: '工程实践',
    category_slug: 'development',
    date: '2026.10.12',
    year: '2026',
    read_time: '6 min',
    tags: ['架构', 'CMS'],
    excerpt: '原文摘要',
    content: {
      lead: '原文导语保持不变',
      sections: [
        {
          heading: '第一节',
          body: ['旧段落内容'],
          quote: '旧引述文字',
          code: { language: 'ts', filename: 'sample.ts', snippet: 'const v = 1;' },
          table: { headers: ['指标', '状态'], rows: [['同步', '旧状态']] },
          callout: { type: 'note', text: '旧提示框文本' },
        },
      ],
    },
    translations: {
      ja: {
        title: '既存の日本語タイトル',
        content: { lead: '既存の日本語リード', sections: [{ heading: '第1節', body: ['既存の本文'] }] },
      },
    },
    status: 'published',
    sort_order: 4,
    published_at: '2026-10-12T00:00:00Z',
    created_at: '2026-10-12T00:00:00Z',
    updated_at: '2026-10-12T00:00:00Z',
  });

  await login(page);
  await page.goto('/admin/import');
  const jsonInput = page.locator('#content-package-json');

  const articlePatchJson = JSON.stringify({
    schemaVersion: '1.0',
    kind: 'article',
    slug: 'deep-article-sync',
    sort_order: 12,
    zh: {
      content: {
        sections: [
          {
            heading: '第一节',
            body: ['新段落内容（节数不变）'],
            quote: '旧引述文字',
            code: { language: 'ts', filename: 'sample.ts', snippet: 'const v = 2;' },
            table: { headers: ['指标', '状态'], rows: [['同步', '已校验']] },
            callout: { type: 'warning', text: '新警告提示文本' },
          },
        ],
      },
    },
  }, null, 2);

  await jsonInput.fill(articlePatchJson);
  await page.getByRole('button', { name: '解析并预览内容包' }).click();

  const diffTable = page.locator('.admin-import-diff-table');
  await expect(diffTable).toContainText('排序权重');
  await expect(diffTable).toContainText('新段落内容（节数不变）');
  await expect(diffTable).toContainText('const v = 2;');
  await expect(diffTable).toContainText('已校验');
  await expect(diffTable).toContainText('[warning] 新警告提示文本');
  await page.screenshot({ path: path.join(screenshotDir, 'admin-import-article-deep-diff.png'), fullPage: true });

  // Simulate another writer modifying the record after analyze but before save
  state.articles[0]!.updated_at = '2026-12-10T18:00:00Z';
  state.articles[0]!.title = '并发窗口刚更新过的标题';

  await page.getByLabel(/确认更新已存在的「deep-article-sync」记录/).check();
  await page.getByRole('button', { name: '更新并立即发布' }).click();

  // Save must abort without overwriting concurrent edit or losing JSON input
  await expect(page.getByRole('region', { name: '并发更新冲突处理' })).toBeVisible();
  await expect(jsonInput).toHaveValue(articlePatchJson);
  expect(state.articles[0]?.title).toBe('并发窗口刚更新过的标题');
  expect(state.articles[0]?.sort_order).toBe(4);

  // Refresh latest snapshot & diff, then complete update preserving concurrent title & JA translation
  await page.getByRole('button', { name: '重新拉取最新记录并对比差异' }).click();
  await expect(page.getByText('当前标题：并发窗口刚更新过的标题')).toBeVisible();
  await page.getByLabel(/确认更新已存在的「deep-article-sync」记录/).check();
  await page.getByRole('button', { name: '更新并立即发布' }).click();
  await expect(page.getByRole('status')).toContainText('内容包已校验并发布');
  expect(state.articles[0]?.title).toBe('并发窗口刚更新过的标题');
  expect(state.articles[0]?.sort_order).toBe(12);
  expect(state.articles[0]?.content?.lead).toBe('原文导语保持不变');
  expect(state.articles[0]?.translations?.ja?.title).toBe('既存の日本語タイトル');

  expect(errors).toEqual([]);
});

test('Article detail modal reports accurate body language state for partial EN and JA->EN->ZH fallback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);

  state.articles.push(
    {
      id: 'art-en-title-zh-body',
      slug: 'en-title-zh-body',
      title: '中文原题',
      subtitle: '副标题',
      category: '随笔',
      category_slug: 'notes',
      date: '2026.12.10',
      year: '2026',
      read_time: '3 min',
      excerpt: '中文摘要',
      content: {
        lead: '这段正文仍是中文，没有英文翻译。',
        sections: [{ heading: '中文正文章节', body: ['仅提供中文正文的内容。'] }],
      },
      tags: ['测试'],
      translations: {
        en: {
          title: 'English Heading With Chinese Body',
          excerpt: 'English summary exists while body stays Chinese.',
        },
      },
      status: 'published',
      sort_order: 1,
      published_at: '2026-12-10T00:00:00Z',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    },
    {
      id: 'art-ja-via-en',
      slug: 'ja-via-en-body',
      title: '中文标题',
      subtitle: '',
      category: '工程',
      category_slug: 'development',
      date: '2026.12.10',
      year: '2026',
      read_time: '4 min',
      excerpt: '中文摘要',
      content: {
        lead: '中文导语',
        sections: [{ heading: '第一节', body: ['中文段落'] }],
      },
      tags: ['i18n'],
      translations: {
        en: {
          title: 'English Fallback Title',
          excerpt: 'English excerpt',
          content: {
            lead: 'English lead displayed via ja -> en fallback chain.',
            sections: [{ heading: 'English Section', body: ['English body content.'] }],
          },
        },
        ja: {
          title: '日本語見出しのみ（本文は英語へフォールバック）',
        },
      },
      status: 'published',
      sort_order: 2,
      published_at: '2026-12-10T00:00:00Z',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    }
  );

  await page.goto('/en/?note=en-title-zh-body');
  const enDialog = page.getByRole('dialog');
  await expect(enDialog).toContainText('English Heading With Chinese Body');
  await expect(enDialog).toContainText('这段正文仍是中文，没有英文翻译。');
  await expect(enDialog.locator('.article-fallback-banner')).toContainText('The body of this note is currently displayed in Chinese.');
  await page.screenshot({ path: path.join(screenshotDir, 'public-note-partial-fallback-en.png'), fullPage: false });

  await page.goto('/ja/?note=ja-via-en-body');
  const jaDialog = page.getByRole('dialog');
  await expect(jaDialog).toContainText('日本語見出しのみ');
  await expect(jaDialog).toContainText('English body content.');
  await expect(jaDialog.locator('.article-fallback-banner')).toContainText('この記事の日本語訳はまだないため、本文は英語版で表示されています。');

  expect(errors).toEqual([]);
});

test('Content import shows explicit post-save status, blocks silent unpublish without offline confirmation, and enforces atomic translation concurrency on PATCH', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = attachErrorWatchers(page);
  const state = await fixture(page);
  state.projects.push({
    id: 'proj-publish-lock',
    slug: 'stilldue',
    title: 'StillDue',
    subtitle: '原有中文副标题',
    tagline: '原有中文定位',
    category: 'android',
    category_label: 'Android / Kotlin',
    year: '2026',
    featured: true,
    description: '原有简介',
    overview: '原有概览',
    features: ['持续提醒'],
    development_notes: '原有工程说明',
    challenges_solutions: [],
    tech_stack: ['Kotlin'],
    github_url: '',
    live_url: 'https://stilldue.songisle.xyz/',
    cover_image: '',
    image_theme: { bgColor: '#1E293B', accentColor: '#38BDF8', type: 'mobile' },
    translations: {},
    translations_updated_at: null,
    status: 'published',
    sort_order: 1,
    published_at: '2026-12-01T00:00:00Z',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  });

  await login(page);
  await page.goto('/admin/import');
  const jsonInput = page.locator('#content-package-json');

  const patchJson = JSON.stringify({
    schemaVersion: '1.0',
    kind: 'project',
    slug: 'stilldue',
    zh: { subtitle: '新版本副标题' },
  }, null, 2);
  await jsonInput.fill(patchJson);
  await page.getByRole('button', { name: '解析并预览内容包' }).click();

  // 1. Before clicking either action, user sees post-save publication statuses and published->draft offline warning
  const statusRegion = page.getByRole('region', { name: '保存后发布状态说明' });
  await expect(statusRegion).toContainText('更新并存为草稿');
  await expect(statusRegion).toContainText('内容会从公开网站下线');
  await expect(statusRegion).toContainText('更新并立即发布');
  await expect(page.getByRole('note', { name: '下线风险提示' })).toContainText('内容将从公开网站下线');

  // Switch Diff target status preview to match draft and verify Diff shows published -> draft & unpublish impact
  await page.getByRole('group', { name: '按目标保存状态预览差异' }).getByRole('button', { name: '按存为草稿对比' }).click();
  await expect(page.locator('.admin-import-diff-table')).toContainText('清空发布时间（内容会立即从公开网站下线）');

  // 2. Simulate TOCTOU race where ONLY translations changed independently between GET pre-check and atomic PATCH
  let triggerTranslationRace = false;
  await page.route('https://backend-v1-test.supabase.co/rest/v1/projects*', async route => {
    const req = route.request();
    if (req.method() === 'PATCH' && triggerTranslationRace) {
      triggerTranslationRace = false;
      state.projects[0]!.translations = { ja: { title: '独立线程新增日文' } };
      state.projects[0]!.translations_updated_at = '2026-12-11T12:30:00Z';
      // Intentionally leave updated_at unchanged to prove atomic condition checks translations_updated_at!
    }
    await route.fallback();
  });

  await page.getByLabel(/确认更新已存在的「stilldue」记录/).check();

  // Clicking "更新并存为草稿" without confirming offline unpublish must block & protect live status
  await page.getByRole('button', { name: '更新并存为草稿' }).click();
  await expect(page.getByRole('alert')).toContainText('下线');
  expect(state.projects[0]?.status).toBe('published');

  // Now arm TOCTOU translation race, confirm offline transition, and attempt draft save -> atomic PATCH rejects
  triggerTranslationRace = true;
  await page.getByLabel(/确认将已发布内容「StillDue」转为草稿并从公开网站下线/).check();
  await page.getByRole('button', { name: '更新并存为草稿' }).click();
  await expect(page.getByRole('alert')).toContainText('静默覆盖');
  await expect(jsonInput).toHaveValue(patchJson);
  expect(state.projects[0]?.status).toBe('published');
  expect(state.projects[0]?.translations?.ja?.title).toBe('独立线程新增日文');

  // Refresh latest snapshot -> now Diff reflects updated translations, confirm update + offline -> succeeds
  await page.getByRole('button', { name: '解析并预览内容包' }).click();
  await page.getByLabel(/确认更新已存在的「stilldue」记录/).check();
  await page.getByLabel(/确认将已发布内容「StillDue」转为草稿并从公开网站下线/).check();
  await page.screenshot({ path: path.join(screenshotDir, 'admin-import-offline-status-confirm.png'), fullPage: true });
  await page.getByRole('button', { name: '更新并存为草稿' }).click();
  await expect(page.getByRole('status')).toContainText('内容包已校验并保存为草稿');
  expect(state.projects[0]?.status).toBe('draft');
  expect(state.projects[0]?.published_at).toBeNull();
  expect(state.projects[0]?.translations?.ja?.title).toBe('独立线程新增日文');

  expect(errors).toEqual([]);
});
