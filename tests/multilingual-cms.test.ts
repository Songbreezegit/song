import { describe, expect, it } from 'vitest';
import { getArticleFallbackNoticeKey, resolveArticle, resolveProject } from '../src/data/i18nDataResolvers';
import {
  evaluateArticleTranslationStates,
  evaluateProjectTranslationStates,
  getProjectLanguageFields,
  setProjectLanguageFields,
} from '../src/lib/contentI18n';
import {
  diffArticleWithExisting,
  diffProjectWithExisting,
  mergeArticlePackageWithExisting,
  mergeIncomingProjectTranslations,
  mergeProjectPackageWithExisting,
  parseContentPackageJson,
  SAMPLE_ARTICLE_PACKAGE_JSON,
  SAMPLE_PROJECT_PACKAGE_JSON,
} from '../src/lib/contentPackage';
import { evaluateArticlePublishChecks, evaluateProjectPublishChecks } from '../src/lib/contentPublishCheck';
import { articleRecordToUiModel, projectRecordToUiModel, type ArticleRecord, type ProjectRecord } from '../src/types/database';
import { createProjectDraft, serializeProjectDraft } from '../src/admin/features/projects/projectForm';
import { createArticleDraft, serializeArticleDraft } from '../src/admin/features/articles/articleForm';

describe('CMS M4 multilingual parsing, resolvers, completeness & packages', () => {
  it('prioritizes DB translations over legacy local translations without altering ID or slug', () => {
    const dbRecord: ProjectRecord = {
      ...createProjectDraft(),
      id: '0938da78-5a9a-4146-99f0-2af26548b87f',
      slug: 'lizhang',
      title: '礼账 · Lizhang',
      subtitle: '礼金记账',
      translations: {
        en: {
          title: 'LizhangApp (DB)',
          subtitle: 'DB Gift Tracker',
          overview: 'Database overview v1.0.0',
        },
        ja: {
          title: 'LizhangApp (DB JA)',
        },
      },
      created_at: '2026-09-01T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    };

    const uiModel = projectRecordToUiModel(dbRecord);
    const en = resolveProject(uiModel, 'en');
    expect(en.id).toBe(dbRecord.id);
    expect(en.slug).toBe('lizhang');
    expect(en.title).toBe('LizhangApp (DB)');
    expect(en.subtitle).toBe('DB Gift Tracker');
    expect(en.overview).toBe('Database overview v1.0.0');
    // Partial DB EN preserves legacy fallback for fields not yet stored in DB EN
    expect(en.features.length).toBeGreaterThan(0);

    const ja = resolveProject(uiModel, 'ja');
    expect(ja.id).toBe(dbRecord.id);
    expect(ja.slug).toBe('lizhang');
    expect(ja.title).toBe('LizhangApp (DB JA)');
  });

  it('resolves full 3-language articles and falls back cleanly for partial/missing translations', () => {
    const articleRecord: ArticleRecord = {
      ...createArticleDraft(),
      id: 'art-1',
      slug: 'test-multilingual-note',
      title: '中文标题',
      subtitle: '中文副标题',
      category: '工程',
      tags: ['标签A'],
      excerpt: '中文摘要',
      content: { lead: '中文导语', sections: [{ heading: '第一节', body: ['中文段落'] }] },
      translations: {
        en: {
          title: 'English Title',
          excerpt: '',
          content: { lead: 'English Lead', sections: [] },
        },
      },
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };

    const ui = articleRecordToUiModel(articleRecord);
    const resolvedEn = resolveArticle(ui, 'en');
    expect(resolvedEn.id).toBe('art-1');
    expect(resolvedEn.slug).toBe('test-multilingual-note');
    // Partial EN translation has lead only while sections fall back to Chinese -> must remain fallback
    expect(resolvedEn.isFallback).toBe(true);
    expect(resolvedEn.translationStatus.hasIndependentTitle).toBe(true);
    expect(resolvedEn.translationStatus.hasIndependentExcerpt).toBe(false);
    expect(resolvedEn.translationStatus.hasIndependentContent).toBe(false);
    expect(resolvedEn.translationStatus.isPartialFallback).toBe(true);
    expect(resolvedEn.translationStatus.contentLanguage).toBe('zh');
    expect(getArticleFallbackNoticeKey(resolvedEn)).toBe('notes.fallbackPartialBodyNotice');
    expect(resolvedEn.title).toBe('English Title');
    // Empty excerpt / sections in partial EN translation fall back to Chinese instead of blanking out
    expect(resolvedEn.excerpt).toBe('中文摘要');
    expect(resolvedEn.content.lead).toBe('English Lead');
    expect(resolvedEn.content.sections).toEqual([{ heading: '第一节', body: ['中文段落'] }]);

    const resolvedJa = resolveArticle(ui, 'ja');
    expect(resolvedJa.title).toBe('English Title');
    expect(resolvedJa.isFallback).toBe(true);
    expect(resolvedJa.translationStatus.titleLanguage).toBe('en');
    expect(resolvedJa.translationStatus.contentLanguage).toBe('zh');

    const fullEnArticle = articleRecordToUiModel({
      ...articleRecord,
      translations: {
        en: {
          title: 'English Title',
          excerpt: 'English excerpt',
          content: { lead: 'English Lead', sections: [{ heading: 'Section 1', body: ['English para'] }] },
        },
      },
    });
    expect(resolveArticle(fullEnArticle, 'en').isFallback).toBe(false);
    const jaViaFullEn = resolveArticle(fullEnArticle, 'ja');
    expect(jaViaFullEn.isFallback).toBe(true);
    expect(jaViaFullEn.translationStatus.contentLanguage).toBe('en');
    expect(getArticleFallbackNoticeKey(jaViaFullEn)).toBe('notes.fallbackBodyEnglishNotice');

    const zhOnly = articleRecordToUiModel({ ...articleRecord, translations: {} });
    expect(resolveArticle(zhOnly, 'en').isFallback).toBe(true);
    expect(getArticleFallbackNoticeKey(resolveArticle(zhOnly, 'en'))).toBe('notes.fallbackNotice');
    expect(resolveArticle(zhOnly, 'ja').isFallback).toBe(true);
    expect(getArticleFallbackNoticeKey(resolveArticle(zhOnly, 'ja'))).toBe('notes.fallbackNotice');
  });

  it('keeps zh/en/ja edits isolated and never marks unsaved or unverified translations complete', () => {
    let draft = createProjectDraft();
    draft.slug = 'stilldue';
    draft = setProjectLanguageFields(draft, 'zh', {
      title: 'StillDue',
      subtitle: '未完成的事，会再提醒你',
      tagline: '随手记下，到时提醒',
      category_label: 'Android / Compose',
      description: '简介',
      overview: '概览',
      features: ['持续提醒'],
      development_notes: '工程说明',
      challenges_solutions: [],
    });
    draft = setProjectLanguageFields(draft, 'en', {
      title: 'StillDue',
      subtitle: 'Reminders that come back',
      tagline: 'Capture what matters',
      category_label: 'Android / Kotlin',
      description: 'EN description',
      overview: 'EN overview',
      features: ['Persistent reminders'],
      development_notes: 'EN dev notes',
      challenges_solutions: [],
    });
    draft = setProjectLanguageFields(draft, 'ja', {
      title: 'StillDue JA',
      subtitle: '',
      tagline: '',
      category_label: '',
      description: '',
      overview: '',
      features: [],
      development_notes: '',
      challenges_solutions: [],
    });

    expect(getProjectLanguageFields(draft, 'zh').title).toBe('StillDue');
    expect(getProjectLanguageFields(draft, 'en').subtitle).toBe('Reminders that come back');
    expect(getProjectLanguageFields(draft, 'ja').title).toBe('StillDue JA');

    // Before saving, even full EN must NOT be marked complete!
    const unsavedStates = evaluateProjectTranslationStates(draft, null);
    expect(unsavedStates.en.displayStatus).toBe('unsaved');
    expect(unsavedStates.ja.displayStatus).toBe('unsaved');

    const saved: ProjectRecord = {
      ...serializeProjectDraft(draft, 'draft'),
      id: 'stilldue-id',
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
      translation_meta: {
        zh: { status: 'complete', updated_at: '2026-12-10T00:00:00Z', verified_at: '2026-12-10T00:00:00Z' },
        en: { status: 'complete', updated_at: '2026-12-10T00:00:00Z', verified_at: '2026-12-10T00:00:00Z' },
        ja: { status: 'incomplete', updated_at: '2026-12-10T00:00:00Z', verified_at: null },
      },
    };

    const persistedStates = evaluateProjectTranslationStates(draft, saved);
    expect(persistedStates.zh.displayStatus).toBe('complete');
    expect(persistedStates.en.displayStatus).toBe('complete');
    expect(persistedStates.ja.displayStatus).toBe('incomplete');

    // After modifying EN without saving, EN immediately reverts to unsaved!
    const edited = setProjectLanguageFields(draft, 'en', {
      ...getProjectLanguageFields(draft, 'en'),
      subtitle: 'Modified unsaved subtitle',
    });
    const dirtyStates = evaluateProjectTranslationStates(edited, saved);
    expect(dirtyStates.en.displayStatus).toBe('unsaved');
    expect(dirtyStates.zh.displayStatus).toBe('complete');
  });

  it('parses valid Gemini project & article packages, rejects unsafe/invalid payloads, and diffs cleanly', () => {
    const parsedProject = parseContentPackageJson(SAMPLE_PROJECT_PACKAGE_JSON);
    expect(parsedProject.kind).toBe('project');
    expect(parsedProject.draft.slug).toBe('stilldue');
    expect(parsedProject.completeness.zh.status).toBe('complete');
    expect(parsedProject.completeness.en.status).toBe('complete');
    expect(parsedProject.completeness.ja.status).toBe('complete');

    const parsedArticle = parseContentPackageJson(SAMPLE_ARTICLE_PACKAGE_JSON);
    expect(parsedArticle.kind).toBe('article');
    expect(parsedArticle.completeness.zh.status).toBe('complete');
    expect(parsedArticle.completeness.en.status).toBe('complete');
    expect(parsedArticle.completeness.ja.status).toBe('complete');

    expect(() => parseContentPackageJson('{ bad json')).toThrow('JSON 解析失败');
    expect(() => parseContentPackageJson(JSON.stringify({ schemaVersion: '2.0', kind: 'project' }))).toThrow('schemaVersion');
    expect(() => parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'xss',
      github_url: 'javascript:alert(1)',
      zh: { title: 'Test' },
    }))).toThrow('HTTP(S)');

    const existing: ProjectRecord = {
      ...createProjectDraft(),
      id: 'stilldue-id',
      slug: 'stilldue',
      title: 'StillDue 旧名称',
      translations: {
        ja: { title: 'Existing JA', subtitle: 'Existing JA Sub' },
      },
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };
    const partialPkg = parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'stilldue',
      zh: { title: 'StillDue 新名称' },
      en: { title: 'StillDue EN' },
    }));
    expect(partialPkg.kind).toBe('project');
    if (partialPkg.kind === 'project') {
      const merged = mergeIncomingProjectTranslations(existing, partialPkg.draft, true);
      expect(merged.translations?.ja?.title).toBe('Existing JA');
      expect(merged.translations?.en?.title).toBe('StillDue EN');
      const diffs = diffProjectWithExisting(existing, merged);
      expect(diffs.find(item => item.key === 'zh.title')?.changed).toBe(true);
      expect(diffs.find(item => item.key === 'ja.title')?.changed).toBe(false);
    }
  });

  it('evaluates pre-publish checklist accurately for projects and articles', () => {
    const articleDraft = createArticleDraft();
    articleDraft.title = '测试笔记';
    articleDraft.slug = 'test-note';
    const report = evaluateArticlePublishChecks(articleDraft, null, d => serializeArticleDraft(d));
    expect(report.canPublish).toBe(true);
    expect(report.checks.find(c => c.id === 'title-slug')?.complete).toBe(true);
    expect(report.checks.find(c => c.id === 'card-intro')?.complete).toBe(false);
    expect(report.checks.find(c => c.id === 'multilingual')?.complete).toBe(false);

    const projectDraft = createProjectDraft();
    projectDraft.title = 'Bad Link Project';
    projectDraft.slug = 'bad-link';
    projectDraft.github_url = 'javascript:alert(1)';
    const projReport = evaluateProjectPublishChecks(projectDraft, null, d => serializeProjectDraft(d));
    expect(projReport.securityValid).toBe(false);
    expect(projReport.canPublish).toBe(false);

    expect(evaluateArticleTranslationStates(articleDraft, null).zh.displayStatus).toBe('unsaved');
  });

  it('preserves omitted fields, same-language sibling fields, and blank placeholders during incremental project update while supporting explicit clear semantics', () => {
    const existing: ProjectRecord = {
      ...createProjectDraft(),
      id: 'stilldue-id',
      slug: 'stilldue',
      title: 'StillDue',
      subtitle: '原有中文副标题',
      tagline: '原有中文定位',
      category: 'android',
      category_label: 'Android / Kotlin',
      year: '2025',
      featured: true,
      description: '原有中文简介',
      overview: '原有中文概览',
      features: ['持续提醒', '子清单'],
      development_notes: '原有工程说明',
      challenges_solutions: [{ challenge: '挑战1', solution: '解法1' }],
      tech_stack: ['Kotlin', 'Compose'],
      github_url: 'https://github.com/Songbreezegit/example',
      live_url: 'https://stilldue.songisle.xyz/',
      cover_image: '/assets/work/stilldue.webp',
      image_theme: { bgColor: '#112233', accentColor: '#44AAFF', type: 'mobile' },
      sort_order: 5,
      status: 'published',
      translations: {
        en: {
          title: 'StillDue EN',
          subtitle: 'Old EN Sub',
          overview: 'Existing EN overview',
          features: ['Existing EN feature'],
          challenges_solutions: [{ challenge: 'EN C1', solution: 'EN S1' }],
        },
        ja: {
          title: 'StillDue JA',
          overview: 'Existing JA overview',
        },
      },
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    };

    const incrementalPkg = parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      mode: 'update',
      slug: 'stilldue',
      cover_image: '',
      image_theme: { accentColor: '#00DD88' },
      zh: {
        overview: '更新后的中文概览',
        features: ['持续提醒', '桌面小组件'],
      },
      en: {
        subtitle: 'New EN Sub',
      },
    }));
    expect(incrementalPkg.kind).toBe('project');
    expect(incrementalPkg.requiresExistingRecord).toBe(true);
    if (incrementalPkg.kind === 'project') {
      const merged = mergeProjectPackageWithExisting(existing, incrementalPkg, true);
      expect(merged.ignoredBlankFields).toContain('cover_image');
      // Shared & Chinese fields not in package are strictly preserved
      expect(merged.draft.title).toBe('StillDue');
      expect(merged.draft.subtitle).toBe('原有中文副标题');
      expect(merged.draft.cover_image).toBe('/assets/work/stilldue.webp');
      expect(merged.draft.github_url).toBe('https://github.com/Songbreezegit/example');
      expect(merged.draft.tech_stack).toEqual(['Kotlin', 'Compose']);
      expect(merged.draft.sort_order).toBe(5);
      expect(merged.draft.featured).toBe(true);
      expect(merged.draft.category).toBe('android');
      expect(merged.draft.status).toBe('published');
      expect(merged.draft.challenges_solutions).toEqual([{ challenge: '挑战1', solution: '解法1' }]);
      expect(merged.draft.image_theme).toEqual({ bgColor: '#112233', accentColor: '#00DD88', type: 'mobile' });
      // Provided Chinese fields updated
      expect(merged.draft.overview).toBe('更新后的中文概览');
      expect(merged.draft.features).toEqual(['持续提醒', '桌面小组件']);
      // Same-language sibling fields & JA preserved
      expect(merged.draft.translations.en?.title).toBe('StillDue EN');
      expect(merged.draft.translations.en?.subtitle).toBe('New EN Sub');
      expect(merged.draft.translations.en?.overview).toBe('Existing EN overview');
      expect(merged.draft.translations.en?.features).toEqual(['Existing EN feature']);
      expect(merged.draft.translations.ja?.overview).toBe('Existing JA overview');

      // Full-field diff covers overview, features, challenges, image_theme, sort_order, etc.
      const diffs = diffProjectWithExisting(existing, merged.draft);
      expect(diffs.find(d => d.key === 'zh.overview')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'zh.features')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'image_theme.accentColor')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'image_theme.bgColor')?.changed).toBe(false);
      expect(diffs.find(d => d.key === 'sort_order')?.changed).toBe(false);
      expect(diffs.find(d => d.key === 'cover_image')?.changed).toBe(false);
      expect(diffs.find(d => d.key === 'en.subtitle')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'en.overview')?.changed).toBe(false);
    }

    // Explicit clear semantics via clear_fields & null
    const clearPkg = parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'stilldue',
      clear_fields: ['zh.challenges_solutions', 'ja'],
      cover_image: null,
      en: { subtitle: null },
    }));
    if (clearPkg.kind === 'project') {
      const cleared = mergeProjectPackageWithExisting(existing, clearPkg, true);
      expect(cleared.draft.cover_image).toBe('');
      expect(cleared.draft.challenges_solutions).toEqual([]);
      expect(cleared.draft.translations.ja).toBeUndefined();
      expect(cleared.draft.translations.en?.subtitle).toBeUndefined();
      expect(cleared.draft.translations.en?.overview).toBe('Existing EN overview');

      const diffs = diffProjectWithExisting(existing, cleared.draft);
      expect(diffs.find(d => d.key === 'cover_image')?.op).toBe('clear');
      expect(diffs.find(d => d.key === 'zh.challenges_solutions')?.op).toBe('clear');
      expect(diffs.find(d => d.key === 'ja.title')?.op).toBe('clear');
    }

    // Disallows clearing core title / slug or mode: create without zh.title
    expect(() => parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      slug: 'stilldue',
      clear_fields: ['zh.title'],
    }))).toThrow('不允许');
    expect(() => parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'project',
      mode: 'create',
      slug: 'stilldue',
      en: { title: 'Only EN' },
    }))).toThrow('zh.title');
  });

  it('diffs full article body content (paragraphs, code, table, callout) even when section count stays equal, and merges partial updates safely', () => {
    const existingArticle: ArticleRecord = {
      ...createArticleDraft(),
      id: 'art-diff-1',
      slug: 'deep-diff-note',
      title: '测试长笔记',
      subtitle: '副标题',
      category: '工程实践',
      category_slug: 'development',
      date: '2026.10.01',
      year: '2026',
      read_time: '6 min',
      sort_order: 3,
      status: 'published',
      tags: ['架构', 'CMS'],
      excerpt: '原有摘要',
      content: {
        lead: '原有导语',
        sections: [
          {
            heading: '第一节',
            body: ['第一段原文'],
            quote: '旧引述',
            code: { language: 'ts', filename: 'a.ts', snippet: 'const a = 1;' },
            table: { headers: ['列1', '列2'], rows: [['A', 'B']] },
            callout: { type: 'note', text: '旧提示' },
          },
        ],
      },
      translations: {
        en: {
          title: 'Deep Diff Note',
          excerpt: 'Existing EN excerpt',
          content: {
            lead: 'Existing EN lead',
            sections: [{ heading: 'Section 1', body: ['Original EN body'] }],
          },
        },
        ja: {
          title: '既存の日本語記事',
          content: { lead: '日本語リード', sections: [{ heading: '第1節', body: ['日本語本文'] }] },
        },
      },
      created_at: '2026-10-01T00:00:00Z',
      updated_at: '2026-10-01T00:00:00Z',
    };

    const updatePkg = parseContentPackageJson(JSON.stringify({
      schemaVersion: '1.0',
      kind: 'article',
      slug: 'deep-diff-note',
      sort_order: 9,
      zh: {
        content: {
          sections: [
            {
              heading: '第一节',
              body: ['第一段修改后文本'],
              quote: '旧引述',
              code: { language: 'ts', filename: 'a.ts', snippet: 'const a = 2;' },
              table: { headers: ['列1', '列2'], rows: [['A', '已变更']] },
              callout: { type: 'warning', text: '新警告提示' },
            },
          ],
        },
      },
      en: {
        excerpt: 'Updated EN excerpt',
      },
    }));

    expect(updatePkg.kind).toBe('article');
    if (updatePkg.kind === 'article') {
      const merged = mergeArticlePackageWithExisting(existingArticle, updatePkg, true);
      // Preserved shared metadata, zh title/lead, EN body/sections, and full JA translation
      expect(merged.draft.title).toBe('测试长笔记');
      expect(merged.draft.date).toBe('2026.10.01');
      expect(merged.draft.read_time).toBe('6 min');
      expect(merged.draft.category_slug).toBe('development');
      expect(merged.draft.sort_order).toBe(9);
      expect(merged.draft.content.lead).toBe('原有导语');
      expect(merged.draft.translations.en?.title).toBe('Deep Diff Note');
      expect(merged.draft.translations.en?.excerpt).toBe('Updated EN excerpt');
      expect(merged.draft.translations.en?.content?.sections).toEqual([{ heading: 'Section 1', body: ['Original EN body'] }]);
      expect(merged.draft.translations.ja?.title).toBe('既存の日本語記事');

      // Section count is STILL 1 === 1, yet diffs MUST detect body, code, table, callout changes!
      const diffs = diffArticleWithExisting(existingArticle, merged.draft);
      expect(diffs.find(d => d.key === 'sort_order')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'zh.sections.0.body')?.changed).toBe(true);
      expect(diffs.find(d => d.key === 'zh.sections.0.code')?.after).toContain('const a = 2;');
      expect(diffs.find(d => d.key === 'zh.sections.0.table')?.after).toContain('已变更');
      expect(diffs.find(d => d.key === 'zh.sections.0.callout')?.after).toContain('[warning] 新警告提示');
      expect(diffs.find(d => d.key === 'zh.sections.0.heading')).toBeUndefined();
      expect(diffs.find(d => d.key === 'zh.sections.0.quote')).toBeUndefined();
      expect(diffs.find(d => d.key === 'en.excerpt')?.changed).toBe(true);

      // Aligning Diff with planned targetStatus clearly flags published -> draft offline impact
      const offlineDiff = diffArticleWithExisting(existingArticle, merged.draft, 'draft');
      expect(offlineDiff.find(d => d.key === 'status')?.changed).toBe(true);
      expect(offlineDiff.find(d => d.key === 'status')?.after).toContain('draft');
      expect(offlineDiff.find(d => d.key === 'published_at')?.op).toBe('clear');
      expect(offlineDiff.find(d => d.key === 'published_at')?.after).toContain('下线');

      const draftBase: ArticleRecord = { ...existingArticle, status: 'draft', published_at: null };
      const publishDiff = diffArticleWithExisting(draftBase, merged.draft, 'published');
      expect(publishDiff.find(d => d.key === 'status')?.after).toContain('published');
      expect(publishDiff.find(d => d.key === 'published_at')?.op).toBe('add');
    }
  });
});
